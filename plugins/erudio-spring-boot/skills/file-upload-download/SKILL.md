---
name: file-upload-download
description: Multipart file upload and download on Spring Boot 4 — interactive storage-backend choice (local filesystem, S3-compatible object storage covering AWS/OCI, Azure Blob, Google Cloud Storage, or a database BLOB column, with a performance-at-scale warning on the last one), a FileStorageService interface hardened against path traversal on the filesystem backend, upload/download endpoints with a download URI, multipart limits, dev-environment emulators (LocalStack, Azurite, fake-gcs-server), and unit and integration tests.
---

Before applying this pattern, also read [`../code-organization/SKILL.md`](../code-organization/SKILL.md) and [`../code-style/SKILL.md`](../code-style/SKILL.md) for the project preferences, the base package layout and the code style conventions. Errors use the exceptions of [`../exception-handling/SKILL.md`](../exception-handling/SKILL.md).

# File Upload & Download — erudio style

The client uploads with `multipart/form-data`, receives a name and a download URI, and downloads by that name. **The file name is client input**: every path that touches the disk is built from a validated name and checked to stay inside the storage directory — the exact rules depend on where the bytes actually live (see below).

---

## Choosing a storage backend

**Before generating anything below, ask the developer where uploaded files should actually live.** This is a real architectural decision, not a default to assume:

1. **Local filesystem** — the original shape of this skill. No extra infrastructure, nothing to configure beyond a directory. Does not survive a redeploy to a new container/host unless that directory is a persistent volume, and does not scale past one instance without a shared volume.
2. **Object storage in the cloud** — AWS S3, Azure Blob Storage, Google Cloud Storage, or OCI Object Storage. If this is chosen, ask **which provider** next.
3. **A BLOB column in the application's own database.**

| | Filesystem | Object storage | Database BLOB |
|---|---|---|---|
| Extra infra | None | A bucket/container + credentials | None (reuses the existing database) |
| Scales past one app instance | Only with a shared volume | Yes, natively | Only as far as the database itself scales |
| Dev environment | None needed | LocalStack / Azurite / fake-gcs-server (below) | None needed |
| Serves well behind a CDN | No | Yes | No |

> **Database BLOB — read this before choosing it.** Storing files as `bytea`/`BLOB`/`LONGBLOB`/`varbinary(max)` rows works and needs no new infrastructure, but it does not scale the same way the other two do:
> - Every multi-megabyte file now replicates through the same WAL/binlog/redo log as every other write on that database — backup, restore and replica lag all grow with the size of files stored, not just with transactional row counts.
> - Reading and writing a blob goes through the same buffer pool that caches your indexes and hot data pages; serving large binaries evicts pages that unrelated queries depend on, so file downloads can slow down completely unrelated endpoints under load.
> - File downloads now compete with transactional queries for the same connection pool — there is no way to scale "serving files" independently of "serving the rest of the API" the way an object-storage bucket (or a CDN in front of one) can be scaled on its own.
> - A large blob written inside a transaction holds locks/log space longer than the equivalent metadata-only row would.
>
> Reasonable for small, capped files (a profile picture, a thumbnail, a signed PDF a few hundred KB) at modest volume. Not a substitute for object storage as a general-purpose upload backend, and not something to reach for "because it's simpler" once file size or request volume is unknown — say this explicitly to the developer if they choose it for a general upload feature rather than a small, bounded one.

Once the storage backend is decided, the skill is one `FileStorageService` interface with **one** implementation active at a time, selected by `file.storage-type` (`filesystem` — default, `s3`, `azure-blob`, `gcs`, `database`) — the controller, DTO and API contract never change, only which bean is wired.

---

## Package structure

```
br.com.erudio/
├── config/
│   └── FileStorageConfig.java              # @ConfigurationProperties("file") — nested S3/AzureBlob/Gcs groups
├── services/
│   ├── FileStorageService.java             # interface: storeFile(MultipartFile), loadFileAsResource(String)
│   ├── LocalFileStorageService.java        # storage-type: filesystem (default)
│   ├── S3FileStorageService.java           # storage-type: s3 — also covers OCI (see the OCI note)
│   ├── AzureBlobFileStorageService.java    # storage-type: azure-blob
│   ├── GcsFileStorageService.java          # storage-type: gcs
│   └── DatabaseFileStorageService.java     # storage-type: database
├── model/
│   └── StoredFile.java                     # only for storage-type: database — @Lob content
├── repository/
│   └── StoredFileRepository.java           # only for storage-type: database
├── controllers/
│   ├── FileController.java
│   └── docs/FileControllerDocs.java        # when the Swagger preference is the interface
├── data/dto/
│   └── UploadFileResponseDTO.java
└── exception/
    ├── FileStorageException.java           # 500
    └── FileNotFoundException.java          # 404
```
Generate **only** the implementation the developer chose, plus the interface and the two exceptions — not all five. The exceptions are the feature-specific ones from `exception-handling` (each with a handler in the global handler; `BadRequestException` is the core one).

---

## application.yml

```yaml
file:
  storage-type: filesystem   # filesystem | s3 | azure-blob | gcs | database
  upload-dir: /Code/UploadDir   # only read when storage-type: filesystem

  s3:                        # only read when storage-type: s3 (AWS or OCI — see the OCI note)
    bucket: my-app-uploads
    region: us-east-1
    endpoint:                 # blank for real AWS; set for LocalStack or OCI's S3-compatible endpoint
    access-key: test
    secret-key: test
    path-style-access: true   # true for LocalStack/OCI; false for real AWS (virtual-hosted style)

  azure-blob:                # only read when storage-type: azure-blob
    connection-string: DefaultEndpointsProtocol=http;AccountName=devstoreaccount1;AccountKey=Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw==;BlobEndpoint=http://127.0.0.1:10000/devstoreaccount1;
    container: my-app-uploads

  gcs:                        # only read when storage-type: gcs
    bucket: my-app-uploads
    project-id: my-app-dev
    host:                      # blank for real GCP; set for fake-gcs-server

spring:
  servlet:
    multipart:
      enabled: true
      file-size-threshold: 2KB
      max-file-size: 200MB
      max-request-size: 215MB
```
- `upload-dir` is created at startup by `LocalFileStorageService`. A path with a leading `/` and no drive resolves against the current drive root on Windows — prefer a path from an environment variable (`${UPLOAD_DIR:...}`) in real projects. In the test `application.yml` (a full copy of the main one — see `code-organization`) point it at `target/test-uploads` (Gradle: `build/test-uploads`), so tests never write to the machine's root.
- The connection-string default above is Azurite's **well-known** development account key — never a real secret, safe to commit; the real production connection string is an environment variable.
- `max-file-size` / `max-request-size` are the limits that protect the server; set them to what the feature needs, not to a large default. With `storage-type: database`, also check the database driver's own payload limit (MySQL's `max_allowed_packet` is 64 MB by default and must be raised for anything close to `max-file-size`).

---

## FileStorageConfig

```java
@Configuration
@ConfigurationProperties(prefix = "file")
public class FileStorageConfig {

    private String storageType = "filesystem";
    private String uploadDir;
    private S3 s3 = new S3();
    private AzureBlob azureBlob = new AzureBlob();
    private Gcs gcs = new Gcs();

    // getters, setters

    public static class S3 {
        private String bucket;
        private String region;
        private String endpoint;
        private String accessKey;
        private String secretKey;
        private boolean pathStyleAccess;
        // getters, setters
    }

    public static class AzureBlob {
        private String connectionString;
        private String container;
        // getters, setters
    }

    public static class Gcs {
        private String bucket;
        private String projectId;
        private String host;
        // getters, setters
    }
}
```

## UploadFileResponseDTO

Unchanged regardless of backend — the API contract does not change when the storage backend does:

```java
public class UploadFileResponseDTO implements Serializable {

    private static final long serialVersionUID = 1L;

    private String fileName;
    private String fileDownloadUri;
    private String fileType;
    private long size;

    public UploadFileResponseDTO() {}

    public UploadFileResponseDTO(String fileName, String fileDownloadUri, String fileType, long size) {
        this.fileName = fileName;
        this.fileDownloadUri = fileDownloadUri;
        this.fileType = fileType;
        this.size = size;
    }

    // getters, setters, equals, hashCode
}
```
With `storage-type: database`, `fileName` in the response is the **generated storage id**, not the original name (see the database backend below) — the same trade-off the filesystem backend already documents as optional ("prefix the stored name with a generated id"), just made mandatory by that backend.

---

## FileStorageService

```java
public interface FileStorageService {
    String storeFile(MultipartFile file);
    Resource loadFileAsResource(String name);
}
```
Every implementation below enforces its own version of "the name is client input" — a filesystem path, an object-storage key and a database row id have different threat models, so the checks are not identical.

### Filesystem (default)

Two rules, both enforced here and nowhere else:
1. **Reject a client name that is not a plain file name.** A name that is empty, `.`, `..`, or contains `/`, `\` or a NUL character — `../../etc/x`, `/etc/passwd`, `C:\windows\boot.ini` — is refused with a **400** and nothing is written. (Silently trimming it to its last segment would store the file under a different name than the client asked for.) Never build a path from the raw name: `Path.resolve` with an absolute name **replaces** the base directory.
2. **Check containment on every path you build**, for upload and download: normalize the resolved path and require it to start with the storage directory. `StringUtils.cleanPath` and a `contains("..")` check alone are not enough — cleanPath does not remove a leading `/`, and the check ran after the path was already cleaned. The containment check is the second layer that still holds if the first one is ever loosened.

```java
@Service
@ConditionalOnProperty(prefix = "file", name = "storage-type", havingValue = "filesystem", matchIfMissing = true)
public class LocalFileStorageService implements FileStorageService {

    private static final Logger logger = LoggerFactory.getLogger(LocalFileStorageService.class);

    private final Path fileStorageLocation;

    public LocalFileStorageService(FileStorageConfig fileStorageConfig) {
        this.fileStorageLocation = Paths.get(fileStorageConfig.getUploadDir()).toAbsolutePath().normalize();
        try {
            Files.createDirectories(this.fileStorageLocation);
        } catch (IOException e) {
            throw new FileStorageException("Could not create the directory where files will be stored!", e);
        }
    }

    @Override
    public String storeFile(MultipartFile file) {
        String fileName = safeName(file.getOriginalFilename());
        try (InputStream inputStream = file.getInputStream()) {
            Files.copy(inputStream, resolveInside(fileName), StandardCopyOption.REPLACE_EXISTING);
            logger.info("Stored file {}", fileName);
            return fileName;
        } catch (IOException e) {
            throw new FileStorageException("Could not store file " + fileName + ". Please try again!", e);
        }
    }

    @Override
    public Resource loadFileAsResource(String fileName) {
        try {
            Resource resource = new UrlResource(resolveInside(fileName).toUri());
            if (resource.exists() && resource.isReadable()) return resource;
        } catch (MalformedURLException e) {
            throw new FileNotFoundException("File not found " + fileName, e);
        }
        throw new FileNotFoundException("File not found " + fileName);
    }

    private String safeName(String originalFilename) {
        if (!StringUtils.hasText(originalFilename)) throw new BadRequestException("The file must have a name!");
        String name = originalFilename.strip();
        if (name.equals(".") || name.equals("..") || name.contains("/") || name.contains("\\") || name.indexOf(0) >= 0) {
            throw new BadRequestException("Invalid file name!");
        }
        return name;
    }

    private Path resolveInside(String fileName) {
        Path target = fileStorageLocation.resolve(fileName).normalize();
        if (!target.startsWith(fileStorageLocation)) throw new BadRequestException("Invalid file path!");
        return target;
    }
}
```
- Constructor injection here on purpose: the directory is created while the bean is built, and a field-injected config would not be available yet. (The field-injection preference applies to the other beans.)
- `REPLACE_EXISTING` overwrites a file with the same name. If that is not acceptable, prefix the stored name with a generated id and return that name.
- `StringUtils` is Spring's `org.springframework.util.StringUtils`.
- `@ConditionalOnProperty(..., matchIfMissing = true)` is what makes this backend the default when `file.storage-type` is not set at all — preserves the skill's original behavior for a project that never asks the question.

### Object storage — S3 (covers both AWS and OCI)

Add `software.amazon.awssdk:s3` (resolve the current stable version against the `software.amazon.awssdk:bom`).

An S3 *key* has no directory-traversal concept the way a filesystem path does — `../../evil` is just a literal string to the API, not an operation that escapes anything — so `safeName` here only rejects nonsense (empty, `.`, `..`), it does not need a containment check:

```java
@Service
@ConditionalOnProperty(prefix = "file", name = "storage-type", havingValue = "s3")
public class S3FileStorageService implements FileStorageService {

    private static final Logger logger = LoggerFactory.getLogger(S3FileStorageService.class);

    private final S3Client s3Client;
    private final String bucket;

    public S3FileStorageService(FileStorageConfig config) {
        var s3Config = config.getS3();
        this.bucket = s3Config.getBucket();

        var builder = S3Client.builder()
            .region(Region.of(s3Config.getRegion()))
            .credentialsProvider(StaticCredentialsProvider.create(
                AwsBasicCredentials.create(s3Config.getAccessKey(), s3Config.getSecretKey())))
            .forcePathStyle(s3Config.isPathStyleAccess());
        if (StringUtils.hasText(s3Config.getEndpoint())) {
            builder.endpointOverride(URI.create(s3Config.getEndpoint()));
        }
        this.s3Client = builder.build();
        createBucketIfMissing();
    }

    @Override
    public String storeFile(MultipartFile file) {
        String fileName = safeName(file.getOriginalFilename());
        try {
            s3Client.putObject(
                PutObjectRequest.builder().bucket(bucket).key(fileName).contentType(file.getContentType()).build(),
                RequestBody.fromInputStream(file.getInputStream(), file.getSize()));
            logger.info("Stored object {} in bucket {}", fileName, bucket);
            return fileName;
        } catch (IOException | S3Exception e) {
            throw new FileStorageException("Could not store file " + fileName + ". Please try again!", e);
        }
    }

    @Override
    public Resource loadFileAsResource(String fileName) {
        safeName(fileName);
        try {
            ResponseInputStream<GetObjectResponse> object =
                s3Client.getObject(GetObjectRequest.builder().bucket(bucket).key(fileName).build());
            return new InputStreamResource(object) {
                @Override
                public String getFilename() { return fileName; }
            };
        } catch (NoSuchKeyException e) {
            throw new FileNotFoundException("File not found " + fileName, e);
        }
    }

    private void createBucketIfMissing() {
        try {
            s3Client.headBucket(HeadBucketRequest.builder().bucket(bucket).build());
        } catch (NoSuchBucketException e) {
            s3Client.createBucket(CreateBucketRequest.builder().bucket(bucket).build());
            logger.info("Created bucket {} (did not exist yet)", bucket);
        }
    }

    private String safeName(String name) {
        if (!StringUtils.hasText(name) || name.equals(".") || name.equals("..")) {
            throw new BadRequestException("Invalid file name!");
        }
        return name;
    }
}
```
- `createBucketIfMissing()` is a dev-environment convenience (LocalStack's bucket does not survive a `docker compose down` without a volume). In real AWS/OCI, prefer creating the bucket through infrastructure-as-code and dropping `s3:CreateBucket` from the app's IAM policy — `headBucket` succeeding is then the only thing that runs.
- `InputStreamResource`'s `getFilename()` override is what lets the controller's existing `Content-Disposition` logic (unchanged, see `FileController` below) work without knowing which backend produced the resource.

**Dev environment — LocalStack.** The image you choose decides whether it starts at all — both were checked by running them: **`localstack/localstack:4.11.1` becomes healthy with no account and no token, while `localstack/localstack:latest` exits with code 55** (`License activation failed! … set the LOCALSTACK_AUTH_TOKEN`). S3 itself is on the free "Hobby" plan, but current images want a token before they will start. Pin the tag and no account is needed:
```yaml
services:
  localstack:
    image: localstack/localstack:4.11.1     # starts with no account and no token
    ports:
      - "127.0.0.1:4566:4566"
    environment:
      - SERVICES=s3
```
The bucket lives **only in the container's memory** in the free edition — a restart empties it, and `PERSISTENCE=1` does not change that without a paid token — so there is no volume to mount and nothing that survives `docker compose down`; that is fine for development, and anything that must persist has to be real S3. To run the newest image instead, create a free token at [app.localstack.cloud](https://app.localstack.cloud), use `image: localstack/localstack:latest` and add `- LOCALSTACK_AUTH_TOKEN=${LOCALSTACK_AUTH_TOKEN:?Get a free token at https://app.localstack.cloud}`.
Point `file.s3.endpoint` at `http://localhost:4566`, `file.s3.access-key`/`secret-key` at the fixed dev values `test`/`test` (LocalStack accepts any string as credentials), region at anything valid (`us-east-1`), and `path-style-access: true` — LocalStack does not do virtual-hosted-style DNS resolution for arbitrary bucket names the way real AWS does.

**OCI note.** OCI Object Storage exposes an [Amazon S3 Compatibility API](https://docs.oracle.com/en-us/iaas/Content/Object/Tasks/s3compatibleapi.htm) — the exact same `S3FileStorageService` above works against it unchanged, only the configuration differs:
```yaml
file:
  storage-type: s3
  s3:
    bucket: my-app-uploads
    region: us-ashburn-1
    endpoint: https://<your-namespace>.compat.objectstorage.us-ashburn-1.oraclecloud.com
    access-key: <Customer Secret Key access key>
    secret-key: <Customer Secret Key secret key>
    path-style-access: true
```
`<your-namespace>` is the tenancy's Object Storage namespace (not the bucket name); the access/secret pair comes from a **Customer Secret Key** generated for the user (Identity → Users → Customer Secret Keys), not the tenancy's normal OCI API signing key. There is no free local emulator for OCI Object Storage — for local dev, either point straight at a real (free-tier) OCI bucket, or reuse the LocalStack container above and swap back to the real `endpoint`/credentials only in staging/production.

### Object storage — Azure Blob Storage

Add `com.azure:azure-storage-blob` (resolve the current stable version).

```java
@Service
@ConditionalOnProperty(prefix = "file", name = "storage-type", havingValue = "azure-blob")
public class AzureBlobFileStorageService implements FileStorageService {

    private static final Logger logger = LoggerFactory.getLogger(AzureBlobFileStorageService.class);

    private final BlobContainerClient container;

    public AzureBlobFileStorageService(FileStorageConfig config) {
        var blobConfig = config.getAzureBlob();
        this.container = new BlobContainerClientBuilder()
            .connectionString(blobConfig.getConnectionString())
            .containerName(blobConfig.getContainer())
            .buildClient();
        if (!container.exists()) {
            container.create();
            logger.info("Created container {} (did not exist yet)", blobConfig.getContainer());
        }
    }

    @Override
    public String storeFile(MultipartFile file) {
        String fileName = safeName(file.getOriginalFilename());
        try (InputStream inputStream = file.getInputStream()) {
            container.getBlobClient(fileName).upload(inputStream, file.getSize(), true);
            logger.info("Stored blob {}", fileName);
            return fileName;
        } catch (IOException e) {
            throw new FileStorageException("Could not store file " + fileName + ". Please try again!", e);
        }
    }

    @Override
    public Resource loadFileAsResource(String fileName) {
        safeName(fileName);
        BlobClient blob = container.getBlobClient(fileName);
        if (!blob.exists()) throw new FileNotFoundException("File not found " + fileName);
        var out = new ByteArrayOutputStream();
        blob.downloadStream(out);
        return new ByteArrayResource(out.toByteArray()) {
            @Override
            public String getFilename() { return fileName; }
        };
    }

    private String safeName(String name) {
        if (!StringUtils.hasText(name) || name.equals(".") || name.equals("..")) {
            throw new BadRequestException("Invalid file name!");
        }
        return name;
    }
}
```
`downloadStream(OutputStream)` buffers the whole blob in memory before returning it — fine at this feature's scale; for files large enough to matter, `BlobClient.getBlockBlobClient().getBlobOutputStream()` (upload side) and a chunked `BlobInputStream` (download side) avoid the full buffer, at the cost of more code.

**Dev environment — Azurite** (Microsoft's own official emulator):
```yaml
services:
  azurite:
    image: mcr.microsoft.com/azure-storage/azurite
    command: ["azurite-blob", "--blobHost", "0.0.0.0", "--skipApiVersionCheck"]
    ports:
      - "10000:10000"   # Blob service only — Queue and Table are not needed here
```
`--skipApiVersionCheck` is not decoration: checked against the current Azure Blob SDK for Go, **without it Azurite answered `400 The API version 2026-12-06 is not supported by Azurite`** — the SDK asks for a storage API version newer than the emulator's and Azurite refuses it. Whether a given SDK version of yours hits the same wall depends on the API version it requests, so keep the flag: it only relaxes that check. `--blobHost 0.0.0.0` makes the emulator reachable from another container.
The connection string in `application.yml` above (`AccountName=devstoreaccount1;AccountKey=Eby8vdM...`) is Azurite's fixed, well-known development account — it works against this container with no setup. Point `file.azure-blob.connection-string` at Azurite in dev and at the real Storage Account's connection string (an actual secret — never committed) in staging/production.

### Object storage — Google Cloud Storage

Add `com.google.cloud:google-cloud-storage` (resolve the current stable version).

```java
@Service
@ConditionalOnProperty(prefix = "file", name = "storage-type", havingValue = "gcs")
public class GcsFileStorageService implements FileStorageService {

    private static final Logger logger = LoggerFactory.getLogger(GcsFileStorageService.class);

    private final Storage storage;
    private final String bucket;

    public GcsFileStorageService(FileStorageConfig config) {
        var gcsConfig = config.getGcs();
        this.bucket = gcsConfig.getBucket();

        var builder = StorageOptions.newBuilder().setProjectId(gcsConfig.getProjectId());
        if (StringUtils.hasText(gcsConfig.getHost())) {
            builder.setHost(gcsConfig.getHost()).setCredentials(NoCredentials.getInstance());
        }
        this.storage = builder.build().getService();
        if (storage.get(bucket) == null) {
            storage.create(BucketInfo.of(bucket));
            logger.info("Created bucket {} (did not exist yet)", bucket);
        }
    }

    @Override
    public String storeFile(MultipartFile file) {
        String fileName = safeName(file.getOriginalFilename());
        try {
            storage.create(
                BlobInfo.newBuilder(bucket, fileName).setContentType(file.getContentType()).build(),
                file.getBytes());
            logger.info("Stored object {} in bucket {}", fileName, bucket);
            return fileName;
        } catch (IOException e) {
            throw new FileStorageException("Could not store file " + fileName + ". Please try again!", e);
        }
    }

    @Override
    public Resource loadFileAsResource(String fileName) {
        safeName(fileName);
        Blob blob = storage.get(bucket, fileName);
        if (blob == null) throw new FileNotFoundException("File not found " + fileName);
        return new ByteArrayResource(blob.getContent()) {
            @Override
            public String getFilename() { return fileName; }
        };
    }

    private String safeName(String name) {
        if (!StringUtils.hasText(name) || name.equals(".") || name.equals("..")) {
            throw new BadRequestException("Invalid file name!");
        }
        return name;
    }
}
```
`file.getBytes()` / `blob.getContent()` fully buffer in memory, same trade-off as the Azure backend — `storage.writer(blobInfo)` (a `WriteChannel`) and `storage.reader(blobId)` (a `ReadChannel`) stream instead, for files large enough to justify the extra code.

**Dev environment — fake-gcs-server:**
```yaml
services:
  fake-gcs-server:
    image: fsouza/fake-gcs-server
    command: ["-scheme", "http"]
    ports:
      - "4443:4443"
```
Point `file.gcs.host` at `http://localhost:4443` and `file.gcs.project-id` at any non-empty string (`test-project` — fake-gcs-server does not validate it) — `NoCredentials` is only used when `host` is set, so real GCP (where `host` is left blank) authenticates normally through Application Default Credentials instead.

### Database BLOB

See the warning in "Choosing a storage backend" above before generating this one. The stored row's generated id — not the original filename — is what the client downloads by:

```java
@Entity
@Table(name = "stored_file")
public class StoredFile implements Serializable {

    private static final long serialVersionUID = 1L;

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private String id;

    @Column(nullable = false)
    private String fileName;

    private String contentType;

    @Lob
    @Basic(fetch = FetchType.LAZY)
    private byte[] content;

    // getters, setters
}
```
```java
public interface StoredFileRepository extends JpaRepository<StoredFile, String> {}
```
```java
@Service
@ConditionalOnProperty(prefix = "file", name = "storage-type", havingValue = "database")
public class DatabaseFileStorageService implements FileStorageService {

    private final StoredFileRepository repository;

    public DatabaseFileStorageService(StoredFileRepository repository) {
        this.repository = repository;
    }

    @Override
    public String storeFile(MultipartFile file) {
        String fileName = safeName(file.getOriginalFilename());
        try {
            var stored = new StoredFile();
            stored.setFileName(fileName);
            stored.setContentType(file.getContentType());
            stored.setContent(file.getBytes());
            return repository.save(stored).getId();
        } catch (IOException e) {
            throw new FileStorageException("Could not store file " + fileName + ". Please try again!", e);
        }
    }

    @Override
    public Resource loadFileAsResource(String id) {
        StoredFile stored = repository.findById(id)
            .orElseThrow(() -> new FileNotFoundException("File not found " + id));
        return new ByteArrayResource(stored.getContent()) {
            @Override
            public String getFilename() { return stored.getFileName(); }
        };
    }

    private String safeName(String name) {
        if (!StringUtils.hasText(name)) throw new BadRequestException("The file must have a name!");
        return name;
    }
}
```
- No path or key traversal surface at all here — a `JpaRepository.findById` is a parameterized `WHERE id = ?` — but that safety comes from the database doing the same work object storage does for free, at the buffer-pool cost described above.
- Add a Flyway migration for `stored_file` (`id VARCHAR(36)` — or the equivalent UUID/GUID type per database — `file_name`, `content_type`, `content` as the widest binary column the chosen database offers: MySQL/MariaDB `LONGBLOB`, PostgreSQL `bytea`, SQL Server `varbinary(max)`, Oracle `BLOB`).

---

## FileController

```java
@RestController
@RequestMapping("/api/file/v1")
public class FileController implements FileControllerDocs {

    private static final Logger logger = LoggerFactory.getLogger(FileController.class);

    @Autowired
    private FileStorageService service;

    @PostMapping("/uploadFile")
    @Override
    public UploadFileResponseDTO uploadFile(@RequestParam("file") MultipartFile file) {
        var fileName = service.storeFile(file);

        var fileDownloadUri = ServletUriComponentsBuilder.fromCurrentContextPath()
            .path("/api/file/v1/downloadFile/")
            .path(fileName)
            .toUriString();

        return new UploadFileResponseDTO(fileName, fileDownloadUri, file.getContentType(), file.getSize());
    }

    @PostMapping("/uploadMultipleFiles")
    @Override
    public List<UploadFileResponseDTO> uploadMultipleFiles(@RequestParam("files") MultipartFile[] files) {
        return Arrays.stream(files)
            .map(this::uploadFile)
            .toList();
    }

    @GetMapping("/downloadFile/{fileName:.+}")
    @Override
    public ResponseEntity<Resource> downloadFile(@PathVariable String fileName, HttpServletRequest request) {
        Resource resource = service.loadFileAsResource(fileName);
        String contentType = request.getServletContext().getMimeType(resource.getFilename());
        if (contentType == null) {
            contentType = "application/octet-stream";
            logger.info("Could not determine the file type of {}", resource.getFilename());
        }

        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType(contentType))
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + resource.getFilename() + "\"")
            .body(resource);
    }
}
```
Unchanged from a single-backend version of this skill, on purpose: `FileStorageService` is now an interface, and Spring wires whichever implementation `file.storage-type` selects into this same `@Autowired` field — the controller never branches on backend. `{fileName:.+}` keeps the extension in the path variable (Spring would otherwise cut it as a suffix). `Content-Disposition: attachment` makes browsers download the file instead of rendering it — required for user-supplied content such as `.html` or `.svg`. The upload endpoints need the multipart part names `file` / `files` exactly. The `*ControllerDocs` interface (or annotations on the controller) documents `consumes = MediaType.MULTIPART_FORM_DATA_VALUE`; see `swagger`.

---

## Tests

Unit-test whichever service was generated with `@TempDir` (filesystem) or a constructed config pointing at the dev-environment emulator (object storage) and `MockMultipartFile` — the security/validation cases are the important ones. The filesystem backend's tests, unchanged:

```java
class FileStorageServiceTest {

    @TempDir
    Path tempDir;

    private LocalFileStorageService service;

    private Path uploadDir;

    @BeforeEach
    void setUp() {
        uploadDir = tempDir.resolve("uploads");
        var config = new FileStorageConfig();
        config.setUploadDir(uploadDir.toString());
        service = new LocalFileStorageService(config);
    }

    private static MockMultipartFile upload(String name, String content) {
        return new MockMultipartFile("file", name, "text/plain", content.getBytes());
    }

    @Test
    void storesAFileInsideTheUploadDirectory() throws Exception {
        assertEquals("notes.txt", service.storeFile(upload("notes.txt", "hello")));
        assertArrayEquals("hello".getBytes(), Files.readAllBytes(uploadDir.resolve("notes.txt")));
    }

    @Test
    void aTraversalNameIsRejected() {
        assertThrows(BadRequestException.class, () -> service.storeFile(upload("../../evil.txt", "x")));
        assertFalse(Files.exists(tempDir.resolve("evil.txt")));
    }

    @Test
    void anAbsoluteNameIsRejected() {
        var absolute = tempDir.resolve("outside.txt").toString();
        assertThrows(BadRequestException.class, () -> service.storeFile(upload(absolute, "x")));
        assertFalse(Files.exists(tempDir.resolve("outside.txt")));
    }

    @Test
    void namesThatAreNotAFileAreRejected() {
        assertThrows(BadRequestException.class, () -> service.storeFile(upload("..", "x")));
        assertThrows(BadRequestException.class, () -> service.storeFile(upload(" ", "x")));
    }

    @Test
    void downloadingOutsideTheUploadDirectoryIsRefused() throws Exception {
        Files.writeString(tempDir.resolve("secret.txt"), "top secret");
        assertThrows(BadRequestException.class, () -> service.loadFileAsResource("../secret.txt"));
    }

    @Test
    void downloadingAMissingFileIsNotFound() {
        assertThrows(FileNotFoundException.class, () -> service.loadFileAsResource("missing.txt"));
    }
}
```
Also add a Windows-path case (`"C:\\windows\\..\\boot.ini"` is rejected). For the object-storage backends, an integration test with Testcontainers' generic `GenericContainer` running the same LocalStack/Azurite/fake-gcs-server image as the dev-environment compose file (not a mock of the SDK client) proves the real wire format; for the database backend, the existing `@DataJpaTest`/Testcontainers database from `spring-data-jpa` is enough — no new container. An integration test (extending `AuthenticatedIntegrationTest`, see `integration-testing`) uploads a multi-megabyte file with REST Assured `multiPart`, downloads it through the returned `fileDownloadUri` and compares the bytes; it also checks that the download of a missing file is a 404 with `Accept: application/json`.

---

## Key rules

- Ask which storage backend before generating anything — filesystem, object storage (then which provider), or database BLOB — and generate only that one implementation.
- **Database BLOB has a real performance-at-scale cost** (buffer-pool pressure, replication/backup size, no independent scaling from the transactional workload) — say so explicitly if it's chosen for a general-purpose upload feature, not just a small bounded one.
- The filesystem backend's name is untrusted input needing both a plain-name check and a resolved-path containment check (400 either way); an object-storage key only needs the plain-name check (no containment concept); the database backend needs neither (parameterized `WHERE id = ?`) but returns a generated id, never the original name, as the client's download key.
- Never `Path.resolve` a raw client name on the filesystem backend; an absolute name replaces the base directory.
- OCI Object Storage reuses the S3 implementation verbatim — it is the same Amazon S3 Compatibility API, only `file.s3.endpoint`/region/credentials differ; there is no separate OCI class.
- LocalStack: pin `localstack/localstack:4.11.1` (starts with no account and no token); `latest` exits with code 55 without `LOCALSTACK_AUTH_TOKEN`. Its bucket lives in memory only — a restart empties it.
- Store outside the web root (filesystem) or behind real access controls (object storage/database); serve with `Content-Disposition: attachment`.
- Set multipart limits (`max-file-size`, `max-request-size`) to the feature's real needs; with the database backend, also raise the database driver's own payload limit (e.g. MySQL `max_allowed_packet`).
- Bad client input is a 400 (`BadRequestException`), a missing file is a 404 (`FileNotFoundException`), a storage failure (disk, network, driver) is a 500 (`FileStorageException` with its cause).
- Tests write under `target/` (Gradle: `build/`) or a `@TempDir` for the filesystem backend, and against the same emulator image the dev-environment compose file uses for the object-storage backends — never against real cloud credentials in a test suite.
