# Prestação de contas — ISCAL, Londrina, PR

## Extrato de 2026

Captura do [extrato municipal](https://portal-prefeitura-londrina.equiplano.cloud/relatorio/prestacao-contas/instrucao-normativa-tce/extrato-movimentacao-por-fornecedor) em 31/12/2026 às 05:13 (identificada no próprio CSV), exercício 2026, fornecedor 6528-5, CNPJ 78.614.971/0001-19, Fundo Municipal de Saúde, saldos zerados incluídos. 788300 bytes, SHA-256 47cb7a7e67a2e0bb548fb2d469deb1f0c692a40c0f367aff914bbe08f7fba511. CSV bruto não publicado por conter campos bancários e dados desnecessários. Reprodução: `python3 scripts/consolidar-extrato-saude-londrina-2026.py fms-isc-2026.csv data/politicos/execucao-saude-londrina-2026.json`. O hash impede tratamento inadvertido de outra captura.

| Origem | Número de pagamentos | Coluna Pago |
|---|---:|---:|
| Empenhos de 2026 | 151 | R$ 109.589.016,21 |
| Restos de exercícios anteriores | 14 | R$ 10.208.731,64 |
| Total | 165 | R$ 119.797.747,85 |

Sem estorno de pagamento. Primeira/última data de pagamento: 06/01/2026 e 30/12/2026. O valor Pago não é um comprovante bancário. Calculado em centavos, reconciliado com subtotais, total da despesa e saldos do relatório. Os restos inscritos (R$ 17.720.686,35) coincidem com o saldo a pagar da captura de 2025. Há três registros de liquidação de 2025 carregados na seção de restos de 2026, no total de R$ 640.464,62; preservados na reconciliação, mas não tratados como pagamentos de 2026. Não afirmamos que este recorte represente o fechamento definitivo, nem que inclua outras entidades/transferências diretas.

## Reconciliação das nove propostas específicas

RAG 2025 final, pp. 194–195 (quadro de recursos federais para CNES 2580055): R$ 5.900.013,00. O total específico não equivale a todo o montante destinado à ISCAL. Seis propostas do 14º aditivo somam R$ 4.100.000; Portaria GM/MS 7.599/2025, anexo, confrontada por número normalizado da proposta, emenda, valor e CNES. Para as outras três, registramos a identificação da portaria conforme RAG, sem alegar verificação do item no anexo federal. Os titulares/indicações são atribuídos à fonte, não acusados de conduta irregular.

Relacionamento por proposta com o extrato de 2025 já publicado e com os blocos contábeis de 2026. Sete pagamentos de 2025 (R$ 4.850.000) + quatro de 2026 (R$ 1.050.013) = R$ 5.900.013. A parcela do empenho 009393/2025 aparece em restos de 2026: R$ 245.520,47 em 23/01/2026 (000196) e R$ 504.479,53 em 04/02/2026 (001068). Dois empenhos novos, 001010 e 001011, histórias que identificam expressamente as propostas 3600071-7949-202500 e 3600070-4813-202500, mencionam o 11º aditivo e complementação ao empenho 9393/2025 (SEI 60.028483/2025-69). Pagamentos 001070 e 001071 em 04/02/2026. O extrato comprova registro contábil, não execução cirúrgica. O mesmo valor não pode ser somado novamente aos totais de exercício.

A data de depósito municipal impressa como 16/09/2026 no RAG para 3600067-7212-202500 aparece em ambas as versões consultadas, apesar do relatório municipal registrar pagamento ao prestador em 16/12/2025. Preservar as duas datas e solicitar confirmação documental da ordem bancária, sem classificar como fraude ou corrigir por inferência.

Ata CMS nº 378, 18/03/2026, p. 2: aprovação das contas globais do FMS referentes a 2025 com ressalvas sobre o CISMEPAR e financiamento federal/estadual da APS. Aprovação global não equivale a aprovação individual das nove propostas. A ata é fonte pública, não laudo criminal.

Outros aditivos selecionados (16, 17, 18): metas e condições de pagamento identificadas no Jornal Oficial de 2026. Não somar às nove propostas. Procurar os documentos de produção e auditoria correspondentes. URL, página e SEI em `data/politicos/prestacao-contas-londrina.json`.

Acesso público de processos SEI exigiu verificação humana. Consulta detalhada ao FNS não abriu. Os documentos fiscais e a aprovação individualizada não foram obtidos. Disponibilizamos minuta de pedido de acesso, não enviada/protocolada. Não há prova nesta rodada de desvio nem correspondência entre as nove propostas ou o piso da enfermagem e a informação informal de R$ 16 milhões. Consultas de 2025/2026 são instantâneos, não atualização automática.

## Confronto assistencial em 31/12/2026

O RAG 2025 final (pp. 139 e 255) e a outra versão (p. 139 e 255) imprimem total de R$ 193.156 no quadro de litotripsia. As doze linhas são transcritas em `resultados-assistenciais-londrina.json`; total em centavos calculado: R$ 229.964, diferença R$ 36.808. Quantidade reconciliada: 326. Não há prova de diferença entre pagamentos e execução, apenas divergência aritmética da tabela. Solicitar memória de cálculo sem presumir desvio.

Comunicados oficiais municipais: 08/05/2026 (fila de 190 pacientes de litotripsia zerada segundo SMS), 11/05/2026 (anúncio de conversão temporária dos 18 leitos preexistentes ao SUS), 30/09/2026 (abertura informada em audiência), 29/05/2026 (50 vagas pediátricas utilizadas diariamente de 25 a 28 de maio; 200 por cálculo). São relatos administrativos, não registros individualizados nem testes independentes de cumprimento contratual.

Reprodução do recorte: `python3 scripts/consolidar-evidencias-assistenciais-londrina.py fms-isc-2026.csv data/politicos/evidencias-assistenciais-londrina.json`. Usa o hash da captura anterior, classificação por trechos explícitos do histórico, ano de empenho 2026. Três pagamentos R$ 366.458,56 em seis empenhos para 18 leitos; outro registro de R$ 121.223,27 menciona 30 leitos, separado até confirmação de escopo. Seis pagamentos R$ 97.200 em cinco empenhos de consultas pediátricas, inclusive competência novembro R$ 2.400, cuja vinculação temporal precisa de confirmação. Dez empenhos mencionam litotripsia: dois específicos sem registro de pagamento nessa captura e oito mistos, com outros serviços; não atribuir montantes mistos ou estornos ao mutirão sem documentação. Todos os pagamentos foram testados contra o extrato agregado de 2026, sem duplicidade nem soma adicional. Recorte não inclui possíveis registros com históricos genéricos ou fora do exercício dos empenhos; não prova a inexistência de outros pagamentos. Pedido de informação ampliado, não enviado.
