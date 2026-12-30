# Atualização do radar: coleta controlada

- Checagem diária às 06h15 de Brasília, via workflow **Monitorar e preparar atualização do radar**. São nove fontes (CGU, IBGE, seis arquivos Transferegov e data de atualização do Obrasgov). HEAD indica mudança de metadados, não identidade do conteúdo; IBGE é conferido por hash. Indisponibilidade não vira "sem mudança".
- Coleta completa às segundas-feiras, 06h35 de Brasília, se houver alteração indicada ou fonte inconclusiva/indisponível. Também pode ser iniciada manualmente. O horário do agendador é aproximado.
- A execução usa um ambiente temporário e permissão de leitura. Reproduz a coleta de CGU/IBGE, Londrina, convênios/pagamentos, medições e obras. Dados e vínculos precisam concordar por hash do instantâneo. Nenhuma gravação no repositório, banco ou site.
- Conferência nacional das 27 UFs, totais, vínculos, registros e quatro valores CGU de Londrina; o piloto financeiro histórico permanece intocado. Obras com erro de consulta não geram candidato integral.
- O classificador do próprio radar verifica as 27 UFs, de forma independente, e compara registros novos, ausentes e modificados. Ausência em um instantâneo não prova solução ou irregularidade. O candidato validado é guardado por três dias com manifesto SHA-256, sem ZIPs brutos ou logs com possíveis dados pessoais.
- A publicação ainda depende da reconciliação do piloto financeiro histórico, da revisão editorial de exclusões, das referências de versão da interface e do teste integral do site. Não há promoção automática nem alteração da última base aprovada em caso de falha.
- Sem serviços novos pagos; a rotina é limitada para evitar transferências grandes diariamente e não fazer centenas de consultas quando a fonte não indica atualização.
