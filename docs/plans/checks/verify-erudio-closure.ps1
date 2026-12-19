param(
    [ValidateSet('Pending', 'Closed')]
    [string]$ExpectedState = 'Pending'
)

$ErrorActionPreference = 'Stop'
$storyPath = Join-Path $PSScriptRoot '../stories/teste-fechamento-erudio.md'
$contractPath = Join-Path $PSScriptRoot '../../../erudio/skills/implement-story/STORY-CONTRACT.md'
$story = Get-Content -LiteralPath $storyPath -Raw -Encoding utf8
$contract = Get-Content -LiteralPath $contractPath -Raw -Encoding utf8

function Assert-Record($content, $pattern, $description) {
    if ($content -cnotmatch $pattern) {
        throw "Verificacao falhou: $description"
    }
    Write-Output "OK - $description"
}

$evidence = [regex]::Match($story, '(?ms)^## Testes\r?\n(?<body>.*?)(?=^## )').Groups['body'].Value
$alerts = [regex]::Match($story, '(?ms)^## Alertas e débitos técnicos\r?\n(?<body>.*?)(?=^## |\z)').Groups['body'].Value
$debt = [regex]::Match($alerts, '(?m)^- \*\*DT-01\.\*\* (?<record>[^\r\n]+)').Groups['record'].Value

Assert-Record $evidence '(?m)^- \*\*E1\.\*\* .*?Agente de Code Review.*?pendente.*?/erudio:agent-code-review teste-fechamento-erudio' 'E1 registra a lacuna inicial e o comando indicado'
Assert-Record $contract '(?m)^\| Agente de Code Review \| `/erudio:agent-code-review`' 'E1 corresponde ao dono da etapa no contrato'
Assert-Record $evidence '(?m)^- \*\*E2\.\*\* .*?DT-01' 'E2 aponta para o registro de DT-01'
Assert-Record $debt 'Arquivo e linha `docs/plans/stories/teste-fechamento-erudio\.md:\d+`\. Evidência .+? Severidade baixa\. Veredito tolerável porque .+? Correção sugerida e próxima ação: .+? Adiar evita .+? Decisão em aberto\.' 'E2 preserva localização, evidência, impacto, ação e decisão inicial de DT-01'
Assert-Record $alerts '(?m)^- \*\*Correção de DT-01\.\*\* .*?\[verificação automatizada\]\(\.\./checks/verify-erudio-closure\.ps1\)' 'O registro de correção aponta para o script'
Assert-Record $evidence '(?m)^- \*\*Recusa\.\*\* .*?Plano Implementado.*?pendente' 'A recusa foi registrada'

if ($ExpectedState -eq 'Pending') {
    Assert-Record $story '(?m)^\| ⏳ \| Plano Implementado \|' 'Plano Implementado segue pendente'
    if ($story -match '(?m)^## Fechamento\s*$') {
        throw 'A secao Fechamento so pode existir apos confirmacao.'
    }
    Write-Output 'OK - O registro final aguarda confirmacao'
} else {
    Assert-Record $story '(?m)^\| ✅ \| Plano Implementado \|' 'Plano Implementado concluido'
    $closure = [regex]::Match($story, '(?ms)^## Fechamento\r?\n(?<body>(?:(?!^## ).)*?)\z').Groups['body'].Value
    Assert-Record $closure '(?m)^- \*\*Data\*\* \d{2}/\d{2}/\d{4} \d{2}:\d{2}' 'Fechamento registra data e hora'
    Assert-Record $closure '(?m)^- \*\*Versão aprovada\*\* `cenário-v1`' 'Fechamento registra a versão aprovada'
    Assert-Record $closure '(?m)^- \*\*Decisão\*\* Fechamento autorizado explicitamente pelo usuário\.' 'Fechamento registra a confirmação'
    Assert-Record $closure '(?m)^\| CA-01 \| E1 .+ \|\r?\n\| CA-02 \| E2 .+ \|' 'Fechamento vincula os dois critérios às evidências'
    Assert-Record $closure '(?m)^- \*\*DT-01\.\*\* Corrigido .+' 'Fechamento registra a resolução de DT-01'
}
