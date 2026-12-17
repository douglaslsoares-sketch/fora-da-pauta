$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot '../scripts/importar-camara-anual.ps1')
$dir = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
$anterior = $env:FDP_CAMARA_ANUAIS
try {
    New-Item -ItemType Directory -Path $dir | Out-Null
    $base = Join-Path $dir 'proposicoes-2026.csv'
    $env:FDP_CAMARA_ANUAIS = Join-Path $dir 'novos'
    New-Item -ItemType Directory -Path $env:FDP_CAMARA_ANUAIS | Out-Null
    $novo = Join-Path $env:FDP_CAMARA_ANUAIS 'proposicoes-2027.csv'
    @('id;nome','1;"Teste; A"') | Set-Content -Path $base -Encoding UTF8
    @('id;nome','2;B') | Set-Content -Path $novo -Encoding UTF8
    $dados = @(Importar-CamaraAnual $base)
    if ($dados.Count -ne 2 -or $dados[0].nome -ne 'Teste; A' -or $dados[1].anoArquivoCamara -ne '2027') { throw 'Falha na uniao anual' }
    @('id;outra','2;B') | Set-Content -Path $novo -Encoding UTF8
    $bloqueado = $false
    try { Importar-CamaraAnual $base | Out-Null } catch { $bloqueado = $_.Exception.Message -like 'Colunas anuais*' }
    if (-not $bloqueado) { throw 'Cabecalho incorreto aceito' }
} finally {
    $env:FDP_CAMARA_ANUAIS = $anterior
    if (Test-Path $dir) { Remove-Item -LiteralPath $dir -Recurse -Force }
}
