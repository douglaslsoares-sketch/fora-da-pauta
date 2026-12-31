# Produção hospitalar aprovada — SIH/SUS, ano de processamento 2025

## Finalidade e limites

Este recorte permite consultar a produção hospitalar aprovada pelo SUS em cada estabelecimento executante (CNES) e localização oficial (IBGE/UF), por mês de processamento em 2025. Não demonstra o recebimento de dinheiro em conta, a execução de determinada emenda, nem a realização de atendimento individual. O valor financeiro aprovado não é o valor pago pelo FNS, não é um comprovante de repasse municipal e pode se sobrepor àqueles recursos. Não somar.

A quantidade da fonte representa AIHs processadas. A consulta soma a quantidade das linhas publicadas, sem deduplicar AIHs individuais: o dado não equivale ao número de pacientes únicos nem necessariamente a internações distintas. ANO_MES identifica mês de processamento/movimentação, não data do atendimento.

## Origem, transformação e auditoria

- [Catálogo de produção hospitalar do Ministério da Saúde](https://dadosabertos.saude.gov.br/dataset/sih_producao_hospitalar).
- [Arquivo de 2025](https://s3.sa-east-1.amazonaws.com/ckan.saude.gov.br/saes/drac/SIH_Pprocedimento_Hosp/csv/sih_procedimentos_hospitalares_sus_2025_csv.zip).
- [Dicionário oficial](https://s3.sa-east-1.amazonaws.com/ckan.saude.gov.br/saes/drac/pdf/SIH_prod_procedimentos_hospitalares_SUS.pdf).
- Cadastro IBGE já validado no módulo territorial, com fonte e hash registrados no manifesto.

A coleta em ambiente isolado e sem credenciais de escrita verifica os hashes fixados do ZIP e dicionário, 12 arquivos mensais, esquema e competência. Lê as linhas com CSV delimitado por ponto e vírgula. Calcula valores em centavos e quantidades inteiras sem arredondamento, agrupados por UF, IBGE, CNES e mês. A normalização territorial utiliza código IBGE, conferindo UF e eventual dígito verificador presente. Se um CNES aparece em localidades distintas, não as funde. Usa o nome fantasia válido mais frequente do último mês em que foi informado; mantém o número de variantes. Não publica CNPJ, município de residência de paciente, procedimento, financiamento detalhado ou linhas originais.

Somas mensais e nacionais reconciliam todas as linhas da fonte, inclusive as excluídas por código/território/CNES inválido. A coleta bloqueia exclusões superiores a 0,1% das linhas ou dos valores e exige revisão dos demais casos. Ausência de linha não indica ausência de produção. Pacotes por UF têm tamanho, hash, totais e contagens registrados no manifesto; navegador valida antes de mostrar dados. Os valores podem ser corrigidos pelo Ministério após coleta.

## Atualização

O primeiro recorte contém apenas o ano de 2025. O workflow manual gera candidato, sem publicar automaticamente e sem credenciais de escrita. Alteração no arquivo/dicionário requer revisão dos hashes, dados, recorte, reconciliação, testes e promoção explícita. Nenhuma rotina de produção substitui a base automaticamente.

O SIH registra o CNES 2580055, Londrina/PR, como ISCAL. A consulta apresenta o alias Santa Casa de Londrina (ISCAL), conforme [RAG Saúde de Londrina 2025, quadro 14](https://saude.londrina.pr.gov.br/images/relatorio_gestao/RAG_2025_final.pdf#page=154). O nome original permanece no pacote; o link documental aparece junto ao resultado.
