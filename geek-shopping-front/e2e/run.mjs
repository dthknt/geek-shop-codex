import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { cp, mkdtemp, readdir, realpath, rm, symlink } from 'node:fs/promises';
import { createServer } from 'node:net';
import { basename, dirname, join } from 'node:path';
import { setTimeout } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { origins } from './origins.mjs';

const front = fileURLToPath(new URL('../', import.meta.url));
const api = fileURLToPath(new URL('../../geek-shopping-api/', import.meta.url));
const windows = process.platform === 'win32';
const container = `geek-shopping-e2e-${randomUUID()}`;
const password = randomUUID();
const servers = [];
let databaseRequested = false;
let activeCommand;
let playwright;
let interrupted = false;
let storefront;

function stopProcess(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null || !child.pid) return;
  if (windows) {
    const taskkill = spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], {
      stdio: 'ignore',
      windowsHide: true,
    });
    taskkill.once('error', () => child.kill());
  } else {
    child.kill('SIGINT');
  }
}

function stop() {
  interrupted = true;
  stopProcess(activeCommand);
  stopProcess(playwright);
  for (const server of servers) stopProcess(server);
}

function checkInterrupted() {
  if (interrupted) throw new Error('Execução de integração interrompida.');
}

process.once('SIGINT', stop);
process.once('SIGTERM', stop);

function start(command, args, options = {}) {
  return spawn(command, args, { cwd: front, stdio: 'inherit', ...options });
}

async function run(command, args, { interruptible = true, ...options } = {}) {
  if (interruptible) checkInterrupted();
  const capture = options.stdio === 'pipe';
  const child = start(command, args, options);
  if (interruptible) activeCommand = child;
  let output = '';
  if (capture) {
    child.stdout.setEncoding('utf8').on('data', (chunk) => { output += chunk; });
    child.stderr.pipe(process.stderr);
  }
  const [status] = await once(child, 'close').finally(() => {
    if (activeCommand === child) activeCommand = undefined;
  });
  if (interruptible) checkInterrupted();
  if (status !== 0) throw new Error(`${command} encerrou com código ${status}.`);
  return output.trim();
}

async function availablePort(origin) {
  const socket = createServer().listen(Number(new URL(origin).port), '127.0.0.1');
  await once(socket, 'listening');
  await new Promise((resolve, reject) => socket.close((error) => error ? reject(error) : resolve()));
}

async function waitForApi(server, origin) {
  const deadline = Date.now() + 120_000;
  while (!interrupted && server.exitCode === null && Date.now() < deadline) {
    const response = await fetch(`${origin}/api/product/v1/recent`, {
      signal: AbortSignal.timeout(2000),
    }).catch(() => undefined);
    if (response?.ok) {
      await response.body?.cancel();
      return;
    }
    await setTimeout(300);
  }
  throw new Error(`A API de teste não ficou disponível em ${origin}.`);
}

async function waitForDatabase() {
  const deadline = Date.now() + 90_000;
  while (!interrupted && Date.now() < deadline) {
    const probe = start('docker', ['exec', container, 'mysqladmin', 'ping', '-h', '127.0.0.1', '--silent'], {
      stdio: 'ignore',
    });
    const [status] = await once(probe, 'close');
    if (status === 0) return;
    await setTimeout(500);
  }
  throw new Error('O MySQL descartável não ficou disponível.');
}

try {
  await Promise.all(Object.values(origins).flatMap(({ api, front }) => [availablePort(api), availablePort(front)]));
  await run(windows ? 'cmd.exe' : './mvnw', windows
    ? ['/d', '/c', 'mvnw.cmd', '-q', 'package', '-DskipTests']
    : ['-q', 'package', '-DskipTests'], { cwd: api });

  const storefrontParent = await realpath(front);
  storefront = await realpath(await mkdtemp(join(storefrontParent, '.geek-e2e-')));
  if (dirname(storefront) !== storefrontParent || !basename(storefront).startsWith('.geek-e2e-')) {
    storefront = undefined;
    throw new Error('O diretório temporário da vitrine ficou fora da pasta esperada.');
  }
  const storefrontFiles = [
    'app', 'components', 'hooks', 'public', 'styles', 'next.config.ts', 'package.json',
    'postcss.config.mjs', 'tsconfig.json',
  ];
  await Promise.all(storefrontFiles.map((file) => cp(join(front, file), join(storefront, file), {
    recursive: true,
    filter: (source) => basename(source) !== '__test__',
  })));
  await symlink(join(front, 'node_modules'), join(storefront, 'node_modules'), windows ? 'junction' : 'dir');
  await run(process.execPath, ['node_modules/next/dist/bin/next', 'build'], {
    cwd: storefront,
    env: { ...process.env, API_BACKEND_ORIGIN: origins.production.api, NODE_ENV: 'production' },
  });

  checkInterrupted();
  databaseRequested = true;
  await run('docker', [
    'run', '--detach', '--rm', '--name', container, '--publish', '127.0.0.1::3306',
    '--env', 'MYSQL_DATABASE=geek_shopping_e2e', '--env', 'MYSQL_USER=geek_e2e',
    '--env', 'MYSQL_RANDOM_ROOT_PASSWORD=yes', '--env', 'MYSQL_PASSWORD',
    'mysql:8.4.13',
  ], { env: { ...process.env, MYSQL_PASSWORD: password }, stdio: 'pipe', interruptible: false });
  checkInterrupted();
  await waitForDatabase();
  const binding = await run('docker', ['port', container, '3306/tcp'], { stdio: 'pipe' });

  const binaries = (await readdir(join(api, 'target'))).filter((file) => /^geek-shopping-.+\.jar$/.test(file));
  if (binaries.length !== 1) throw new Error('Esperado um único JAR executável da API.');
  const java = process.env.JAVA_HOME ? join(process.env.JAVA_HOME, 'bin', windows ? 'java.exe' : 'java') : 'java';
  for (const [profile, { api: origin, front: storefrontOrigin }] of Object.entries(origins)) {
    checkInterrupted();
    const server = start(java, ['-jar', join(api, 'target', binaries[0])], {
      cwd: api,
      env: {
        ...process.env,
        DB_URL: `jdbc:mysql://${binding}/geek_shopping_e2e?connectTimeout=2000&allowPublicKeyRetrieval=true&sslMode=DISABLED`,
        DB_USERNAME: 'geek_e2e',
        DB_PASSWORD: password,
        CORS_ALLOWED_ORIGINS: storefrontOrigin,
        SERVER_ADDRESS: '127.0.0.1',
        SERVER_PORT: new URL(origin).port,
        SPRING_PROFILES_ACTIVE: profile,
        SPRING_DATASOURCE_HIKARI_CONNECTION_TIMEOUT: '60000',
      },
    });
    servers.push(server);
    await Promise.race([
      waitForApi(server, origin),
      once(server, 'exit').then(([status]) => { throw new Error(`API ${profile} encerrou com código ${status}.`); }),
    ]);
  }

  checkInterrupted();
  playwright = start(process.execPath, ['node_modules/@playwright/test/cli.js', 'test', ...process.argv.slice(2)], {
    env: { ...process.env, GEEK_E2E_FRONT_DIR: storefront, NODE_ENV: '' },
  });
  const [status] = await once(playwright, 'close');
  process.exitCode = status ?? 1;
} finally {
  for (const server of servers) server.kill();
  try {
    if (databaseRequested) {
      const cleanup = { stdio: 'pipe', interruptible: false };
      const existing = await run('docker', ['ps', '--all', '--quiet', '--filter', `name=^/${container}$`], cleanup);
      if (existing) await run('docker', ['stop', container], cleanup);
    }
  } finally {
    if (storefront) await rm(storefront, { recursive: true, maxRetries: 3, retryDelay: 200 });
  }
}
