# Execução da saúde — piloto de Londrina (ISCAL), 2025

Consulta em 31/12/2026. Fonte: [Extrato Movimentação por Fornecedor](https://portal-prefeitura-londrina.equiplano.cloud/relatorio/prestacao-contas/instrucao-normativa-tce/extrato-movimentacao-por-fornecedor). Selecionar exercício 2025, fornecedor 6528-5, CNPJ 78.614.971/0001-19 (conferir CNPJ, pois há homônimos), incluir saldos zerados; consultar separadamente o Fundo Municipal de Saúde (FMS) e a Autarquia Municipal de Saúde (AMS). Exportar CSV. Os arquivos originais contêm identificadores bancários e outros campos desnecessários, por isso não são publicados no repositório.

- FMS: 550169 bytes; SHA-256 2bb823b7c4ea908b7403e53750a002b139cd5a138df52e3755b5d89bfde5b82b.
- AMS: 179 bytes; SHA-256 f194d9ae0f146d210cd00ae50b797b9512efa49226c0cb239c5bf83e36fa9897; somente cabeçalho/data de atualização neste recorte. Não comprova ausência de pagamentos em outros recortes.

Reprodução: `python3 scripts/consolidar-extrato-saude-londrina.py fms.csv ams.csv data/politicos/execucao-saude-londrina.json`. O consolidador exige os hashes da captura original; uma atualização deve ser reconciliada e revista antes da publicação.

| Origem | Pagamentos | Soma da coluna Pago |
|---|---:|---:|
| Orçamento de 2025 | 128 | R$ 177.652.497,11 |
| Restos a pagar | 19 | R$ 12.349.738,53 |
| Total | 147 | R$ 190.002.235,64 |

Reconciliação com os subtotais e saldos do relatório, em centavos, sem arredondar intermediários. Não houve estorno de pagamento; as retenções são colunas distintas. Pago não representa necessariamente crédito bancário líquido ao hospital, nem corresponde a um único contrato ou a uma emenda. Saldo a pagar não significa, por si, atraso, desvio ou dívida exigível.

O RAG 2025, quadro 27, página impressa 223, indica R$ 15.634.791,25 de complementação do piso da enfermagem. Dezesseis registros do extrato identificados pelos históricos somam exatamente esse montante. Não há comprovante de repasse individual.

Sete extratos contratuais selecionados do Jornal Oficial são identificados com URL, página, data e SEI no JSON. Não são uma coleção exaustiva nem somáveis entre si. O aditivo 14 e seis pagamentos de 16/12/2025 coincidem em valores e propostas (R$ 4,1 milhões). RAG indica depósito municipal de 16/09/2026 para a proposta 3600067-7212-202500; confirmar a discrepância com o órgão, sem inferir erro ou irregularidade. O registro de R$ 500 mil menciona emenda 3084003 e 5º termo, enquanto RAG e extrato do 6º aditivo identificam emenda 30840003 e proposta 36000.595894/2024-00; vínculo sustentado por valor, data e Portaria 3.626/2024, ressalva mantida. A parcela de R$ 750 mil condicionada à produção do 11º aditivo, empenho 009393/2025, não teve liquidação/pagamento no extrato de 2025; período do aditivo se estende a janeiro de 2026. Não exclui pagamento posterior.

Os oito vínculos e o piso são subconjuntos do total, nunca acréscimos. A etapa seguinte exige notas fiscais, documentos de liquidação, comprovação da aplicação, aprovação de contas e consulta a 2026. Não há evidência que identifique esses montantes como a denúncia informal de aproximadamente R$ 16 milhões ou que comprove desvio. Consulta piloto, sem atualização automática dos pagamentos locais.
