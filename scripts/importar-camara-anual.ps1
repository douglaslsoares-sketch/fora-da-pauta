# Os arquivos adicionais so existem durante uma execucao completa.
function Importar-CamaraAnual([string]$Base) {
    $nome = [IO.Path]::GetFileNameWithoutExtension($Base) -replace '-2026$', ''
    $arquivos = @((Get-Item -LiteralPath $Base))
    if ($env:FDP_CAMARA_ANUAIS) {
        $arquivos += @(Get-ChildItem -LiteralPath $env:FDP_CAMARA_ANUAIS -File -Filter "$nome-????.csv" | Sort-Object Name)
    }
    $cabecalho = $null
    foreach ($arquivo in $arquivos) {
        $linha = [IO.File]::ReadLines($arquivo.FullName) | Select-Object -First 1
        if ($null -eq $cabecalho) { $cabecalho = $linha }
        if ($linha -cne $cabecalho) { throw "Colunas anuais divergentes: $($arquivo.Name)" }
        if ($nome -in @("proposicoes","proposicoesAutores")) {
            $anoFonte = $arquivo.BaseName.Split('-')[-1]
            Import-Csv -LiteralPath $arquivo.FullName -Delimiter ";" -Encoding UTF8 | ForEach-Object {
                $_ | Add-Member -NotePropertyName anoArquivoCamara -NotePropertyValue $anoFonte -PassThru
            }
        } else {
            Import-Csv -LiteralPath $arquivo.FullName -Delimiter ";" -Encoding UTF8
        }
    }
}
