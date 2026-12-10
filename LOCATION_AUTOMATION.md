# Fila automática de localizações

Site privado do gestor Carlos: preserve a audiência. Antes de executar em nuvem, use Sites get_site e confirme que a audiência continua restrita ao proprietário. Não envie credenciais a terceiros. Obtenha o acesso de serviço suportado por Sites e use-o apenas na origem exata retornada, em OAI-Sites-Authorization. Esse acesso não representa um visitante e não autoriza PATCH de localizações.

POST /api/location-job, sem corpo, executa uma etapa da fila. A operação só preenche coordenadas vazias como aproximadas ou reaproveita pontos da mesma edificação previamente conferidos. Não recebe coordenadas nem consultas arbitrárias do chamador de serviço. Confirmações definitivas continuam restritas ao perfil gerencial. A fonte externa é Nominatim/OpenStreetMap. Há cache persistente e trava global de 15,5 segundos entre consultas externas.

Em cada rodada, execute até 12 etapas. Respeite waitMs antes da próxima chamada, sem paralelismo. Leituras repetidas reaproveitam o cache. done=true significa que todos os locais restantes foram pesquisados; unresolved registra os que precisam de pesquisa manual. Ao concluir, leia GET /api/inspections, informe o resultado ao gestor e desative a automação temporária vinculada. Um erro do provedor deve pausar a execução e desativar a automação para avaliação; não tente contornar bloqueios. Nenhuma etapa exige nova publicação.

Não sobrescreva pontos existentes. Não altere endereços, decisões ou datas. Não consulte INFOSCIP neste trabalho; a coleta dos processos é uma atividade distinta.
