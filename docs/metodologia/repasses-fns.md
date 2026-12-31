# Repasses municipais de saúde — metodologia inicial

Fonte: [Downloads do Fundo Nacional de Saúde](https://portalfns.saude.gov.br/downloads/), arquivos Repasse FAF com população 2025 e 2026 (acumulado até julho). Não são séries de pagamento em tempo real. O arquivo de 2026 é parcial e não se compara diretamente ao ano inteiro de 2025.

- O recorte compreende somente linhas com TP_REPASSE=MUNICIPAL, TP_REPASSE_ESTADO=N, ST_FAF=S, ST_HU=N e sem DF, cujo código de município IBGE de seis dígitos corresponde de modo inequívoco ao prefixo de sete dígitos do cadastro territorial do Políticos, com UF concordante.
- Os valores bruto e líquido são somados em centavos por município, bloco e grupo de financiamento conforme declaração da fonte. Linha da planilha é unidade de agregação, não ordem bancária individual. Não publicar identificadores bancários, CNPJ, população ou saldos. Saldos se repetem por conta e não podem ser somados por linha.
- O arquivo inclui recursos provenientes de emendas: nunca somar o recorte FNS aos dados de emendas CGU/Transferegov. Pagamento não comprova aplicação, entrega, desvio nem repasse hospitalar final. O recorte não substitui o acompanhamento dos contratos locais ou da Santa Casa de Londrina.
- Cada pacote de UF tem hash e tamanho registrados no manifesto; a validação independente reconcilia municípios, grupos e totais. O navegador confere integridade e não exibe valores em caso de erro. A consulta oficial detalhada, saldos deduplicados, DF e repasses estaduais são etapas posteriores.

## Reconciliação inicial
- 2025: 146.847 linhas de origem, 144.312 elegíveis, 2.535 excluídas; 5.569 municípios.
- 2026 (jan–jul): 116.164 linhas de origem, 113.997 elegíveis, 2.167 excluídas (2.159 estaduais e oito com UF DF); 5.569 municípios.
- Não houve duplicatas exatas, chaves repetidas ou códigos municipais sem vínculo no recorte. Divergências de grafia/nome foram conciliadas por código de seis dígitos e UF, com lista explícita de 14 variantes dos arquivos, conservando o nome IBGE no resultado. Valores do XLSX em ponto flutuante aceitam arredondamento apenas quando resíduo inferior ou igual a 0,0001 centavo; outras precisões bloqueiam coleta.
- Primeira coleta registrada em workflow 52878747159; originais verificados por SHA-256. A coleta posterior pode ser iniciada via workflow manual; caso surja novo arquivo anual/parcial, revisar URL, intervalo e esquema antes de promover. A atualização do Radar não republica este recorte automaticamente.
