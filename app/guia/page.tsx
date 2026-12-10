"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ClipboardList, Download, FileText, Printer, RotateCcw, SlidersHorizontal } from "lucide-react";
import { SiteFooter, SiteHeader } from "@/components/site-shell";

type Status = "Pendente" | "Conforme" | "Não conforme" | "Não verificado" | "Não se aplica";
type Item = { id: string; text: string; finding: string; note?: string };
type Measure = { id: string; title: string; it: string; summary: string; items: Item[]; riskIds?: string[]; riskOnly?: boolean };
type SpecialRisk = { id: string; title: string };

const baseMeasures: Measure[] = [
 {id:"extintores",title:"Extintores",it:"IT 16 · Sistema de proteção por extintores",summary:"Conferir distribuição, identificação, acesso, instalação, conservação e compatibilidade com o risco aprovado.",items:[{id:"e1",text:"Quantidade, tipos e capacidades correspondem ao PSCIP aprovado?",finding:"A quantidade, os tipos ou as capacidades dos extintores divergem do PSCIP aprovado."},{id:"e2",text:"Extintores estão nos locais previstos, desobstruídos e prontamente acessíveis?",finding:"A localização ou o acesso aos extintores está em desacordo com o previsto."},{id:"e3",text:"Sinalização de localização está instalada e visível?",finding:"A sinalização de localização dos extintores está ausente ou sem visibilidade adequada."},{id:"e4",text:"Suportes, altura e fixação estão adequados ao projeto e à IT?",finding:"O suporte, a altura ou a fixação dos extintores está em desacordo com o previsto."},{id:"e5",text:"Lacre, manômetro (quando houver), mangueira, difusor e recipiente aparentam boas condições?",finding:"Foram constatadas condições inadequadas nos componentes ou no recipiente dos extintores."},{id:"e6",text:"Identificação e documentação de manutenção/inspeção estão disponíveis quando aplicável?",finding:"A identificação ou a documentação de manutenção e inspeção exigível dos extintores está indisponível."}]},
 {id:"hidrantes",title:"Hidrantes e/ou Mangotinhos",it:"IT 17 · Sistemas de hidrantes e mangotinhos",summary:"Conferir componentes e operação funcional conforme projeto. Ensaios hidráulicos devem ser executados com segurança e de acordo com procedimento aplicável.",items:[{id:"h1",text:"Pontos, sinalização, acesso e cobertura do abrigo correspondem ao PSCIP?",finding:"Os pontos, a sinalização, o acesso ou a cobertura dos hidrantes divergem do PSCIP."},{id:"h2",text:"Abrigo está identificado, íntegro, desobstruído e permite acesso rápido aos equipamentos?",finding:"O abrigo de hidrante apresenta inadequação de identificação, integridade ou acesso."},{id:"h3",text:"Válvulas, conexões, adaptadores e tampões estão presentes, compatíveis e sem danos aparentes?",finding:"As válvulas, conexões, adaptadores ou tampões do sistema de hidrantes apresentam inadequações."},{id:"h4",text:"Mangueiras têm tipo e comprimento previstos, estão acondicionadas corretamente e sem danos aparentes?",finding:"As mangueiras apresentam inadequação de tipo, comprimento, acondicionamento ou conservação."},{id:"h5",text:"Esguichos e chaves de mangueira estão disponíveis, compatíveis e em boas condições?",finding:"Os esguichos ou as chaves de mangueira apresentam inadequação de disponibilidade, compatibilidade ou conservação."},{id:"h6",text:"Bomba, alimentação elétrica, acionamento manual e sinalização de funcionamento operam conforme projeto?",finding:"O funcionamento da bomba, da alimentação, do acionamento manual ou da sinalização diverge do projeto."},{id:"h7",text:"Reserva técnica de incêndio, sucção, recalque e válvulas apresentam condições compatíveis com o PSCIP?",finding:"A reserva técnica, a sucção, o recalque ou as válvulas apresentam condições incompatíveis com o PSCIP."},{id:"h8",text:"Foi possível verificar funcionamento e desempenho hidráulico nos pontos mais desfavoráveis, conforme procedimento e parâmetros do projeto?",finding:"A verificação de funcionamento e desempenho hidráulico nos pontos mais desfavoráveis ficou em desacordo com o procedimento ou os parâmetros do projeto.",note:"Registrar pressão/vazão aferidas e método. Alcance do jato e vazões dependem do tipo de sistema e do dimensionamento aprovado; não presumir parâmetro único."}]},
 {id:"alarme",title:"Alarme de Incêndio",it:"IT 14 · Sistema de alarme de incêndio",summary:"Verificar central, acionadores, avisadores, alimentação e funcionamento conforme o PSCIP.",items:[{id:"a1",text:"Central está acessível, identificada, energizada e sem indicação de falha?",finding:"A central de alarme apresenta inadequação de acesso, identificação, alimentação ou indicação de falha."},{id:"a2",text:"Acionadores manuais e avisadores estão instalados nos locais previstos e sem obstrução?",finding:"A instalação ou o acesso aos acionadores manuais ou avisadores de alarme está em desacordo com o previsto."},{id:"a3",text:"Acionamento de teste gera indicação na central e sinalização audível/visual prevista?",finding:"O teste de alarme apresentou divergência na indicação da central ou na sinalização sonora ou visual prevista."},{id:"a4",text:"Fonte principal e alimentação de emergência apresentam condição operacional?",finding:"A fonte principal ou a alimentação de emergência do alarme apresenta condição operacional inadequada."},{id:"a5",text:"Laudos, registros ou documentos de comissionamento/manutenção exigíveis estão disponíveis?",finding:"Há laudos, registros ou documentos exigíveis de comissionamento ou manutenção do alarme indisponíveis."}]},
 {id:"iluminacao",title:"Iluminação de Emergência",it:"IT 13 · Iluminação de emergência",summary:"Conferir distribuição, funcionamento e autonomia conforme solução aprovada.",items:[{id:"i1",text:"Luminárias estão nos pontos previstos, fixadas e sem obstrução?",finding:"A localização, a fixação ou a desobstrução das luminárias de emergência está em desacordo com o previsto."},{id:"i2",text:"Com a alimentação normal interrompida em teste seguro, os blocos/luminárias acendem?",finding:"Houve falha no acendimento da iluminação de emergência durante o teste de interrupção da alimentação normal."},{id:"i3",text:"Autonomia e nível de iluminamento foram demonstrados ou verificados conforme procedimento aplicável?",finding:"A autonomia ou o nível de iluminamento da iluminação de emergência não foi demonstrado ou verificado como previsto."},{id:"i4",text:"Fonte central, baterias e circuitos estão identificados e em condição aparente adequada?",finding:"A fonte central, as baterias ou os circuitos da iluminação apresentam inadequação de identificação ou condição aparente."}]},
 {id:"sinalizacao",title:"Sinalização de Emergência",it:"IT 15 · Sinalização de emergência",summary:"Conferir presença, posição, visibilidade e correspondência com rotas e equipamentos previstos.",items:[{id:"s1",text:"Placas de orientação, salvamento, equipamentos e alerta correspondem ao PSCIP?",finding:"A sinalização de orientação, salvamento, equipamentos ou alerta diverge do PSCIP."},{id:"s2",text:"Sinalização está visível, legível, desobstruída e instalada nos locais e alturas previstos?",finding:"A sinalização de emergência apresenta inadequação de visibilidade, legibilidade, desobstrução ou instalação."},{id:"s3",text:"Rotas, saídas e mudanças de direção permanecem identificadas no percurso?",finding:"A identificação de rotas, saídas ou mudanças de direção é insuficiente no percurso."},{id:"s4",text:"Materiais fotoluminescentes/iluminados e sinalizações complementares atendem à solução aprovada?",finding:"Os materiais ou as sinalizações complementares divergem da solução aprovada."}]},
 {id:"saidas",title:"Saídas de Emergência",it:"IT 08 · Saídas de emergência",summary:"Percorrer a rota de fuga e confrontar as condições observadas com o projeto aprovado.",items:[{id:"sai1",text:"Rotas de fuga e saídas permanecem desobstruídas e disponíveis?",finding:"Há obstrução ou indisponibilidade nas rotas de fuga ou nas saídas de emergência."},{id:"sai2",text:"Portas, sentido de abertura, ferragens e dispositivos de abertura estão conformes ao projeto?",finding:"As portas, o sentido de abertura, as ferragens ou os dispositivos de abertura divergem do projeto."},{id:"sai3",text:"Escadas, corrimãos, guarda-corpos, patamares e descarga apresentam integridade e continuidade?",finding:"Foram constatadas inadequações de integridade ou continuidade nos elementos das saídas de emergência."},{id:"sai4",text:"Larguras, quantidade e localização de saídas aparentam corresponder ao projeto aprovado?",finding:"As larguras, a quantidade ou a localização das saídas divergem do projeto aprovado."},{id:"sai5",text:"Portas corta-fogo e elementos de proteção, quando previstos, fecham e permanecem em condição funcional?",finding:"Há inadequação no fechamento ou na condição funcional das portas corta-fogo ou dos elementos de proteção."}]},
 {id:"brigada",title:"Brigada de Incêndio",it:"IT 12 · Brigada de incêndio · IT 03, Anexo E",summary:"Verificar a medida conforme exigência do processo, ocupação, população e documentação apresentada.",items:[{id:"b1",text:"Brigadistas estão identificados e em quantidade compatível com o quadro aprovado?",finding:"A brigada de incêndio apresenta divergência de identificação ou quantitativo em relação ao quadro aprovado."},{id:"b2",text:"A distribuição de brigadistas atende aos pavimentos/turnos previstos?",finding:"A distribuição dos brigadistas por pavimento ou turno diverge da prevista."},{id:"b3",text:"Atestado de formação (Anexo E.6.1/E.6.2, conforme o caso) e certificados estão apresentados e compatíveis?",finding:"A documentação de formação da brigada está incompleta ou incompatível."},{id:"b4",text:"Responsável pela formação e documentação de credenciamento correspondem às exigências aplicáveis?",finding:"A formação da brigada apresenta incompatibilidade quanto ao responsável ou à documentação de credenciamento aplicável."},{id:"b5",text:"Brigadistas conhecem os procedimentos básicos e os recursos disponíveis?",finding:"Os brigadistas demonstraram conhecimento insuficiente dos procedimentos básicos ou dos recursos disponíveis."}]},
 {id:"glp",title:"GLP e central de gás",it:"IT 23 · GLP",summary:"Guia complementar associado aos riscos de gás liquefeito de petróleo indicados no INFOSCIP.",items:[{id:"g1",text:"Central/recipientes estão instalados em local ventilado, desobstruído e protegido conforme projeto?",finding:"A instalação da central ou dos recipientes de GLP diverge do projeto quanto à ventilação, à desobstrução ou à proteção."},{id:"g2",text:"Afastamentos, proteção física, sinalização e extintores correspondem à IT 23 e ao PSCIP?",finding:"Os afastamentos, a proteção física, a sinalização ou os extintores da central de GLP estão em desacordo com a IT 23 ou com o PSCIP."},{id:"g3",text:"Tubulações, válvulas, reguladores, identificação e pontos de consumo apresentam condições aparentes adequadas?",finding:"Foram constatadas condições inadequadas nas tubulações, válvulas, reguladores, identificação ou pontos de consumo de GLP."},{id:"g4",text:"Laudo/ensaio de estanqueidade e documento de responsabilidade técnica estão apresentados quando exigidos?",finding:"Há documentação exigível de estanqueidade ou de responsabilidade técnica do sistema de GLP pendente de apresentação."}],riskIds:["gas_liquefeito","glp_sem_gas_encanado"],riskOnly:true},
 {id:"compartimentacao",title:"Compartimentação Horizontal",it:"IT 07 · Compartimentação horizontal",summary:"Conferir os elementos horizontais previstos no PSCIP e suas condições de integridade.",items:[{id:"c1",text:"Paredes, portas, selagens, registros e demais elementos de compartimentação horizontal permanecem íntegros?",finding:"Foram constatadas deficiências de integridade nos elementos de compartimentação horizontal."},{id:"c2",text:"Aberturas e passagens de instalações mantêm a solução prevista no PSCIP?",finding:"As aberturas ou passagens de instalações na compartimentação horizontal divergem da solução prevista no PSCIP."},{id:"c3",text:"Documentos comprobatórios estão disponíveis quando exigidos?",finding:"A documentação exigível da compartimentação horizontal está indisponível."}]},
 {id:"compartimentacao_vertical",title:"Compartimentação Vertical",it:"IT 07 · Compartimentação vertical",summary:"Conferir os elementos verticais previstos no PSCIP e suas condições de integridade.",items:[{id:"cv1",text:"Elementos de compartimentação vertical, selagens e proteções de aberturas permanecem íntegros?",finding:"Foram constatadas deficiências de integridade nos elementos de compartimentação vertical."},{id:"cv2",text:"Passagens entre pavimentos, shafts e fachadas mantêm a solução prevista no PSCIP?",finding:"As passagens entre pavimentos, shafts ou fachadas divergem da solução prevista no PSCIP."},{id:"cv3",text:"Documentos comprobatórios estão disponíveis quando exigidos?",finding:"A documentação exigível da compartimentação vertical está indisponível."}]},
 {id:"sprinklers",title:"Sistema de Chuveiros Automáticos (SPK)",it:"IT 18 · Chuveiros automáticos",summary:"Conferir componentes visíveis e documentação/ensaios requeridos, conforme projeto aprovado.",items:[{id:"sp1",text:"Chuveiros estão presentes, desobstruídos, sem pintura/danos e com afastamentos aparentes livres?",finding:"Os chuveiros automáticos apresentam inadequação de instalação, desobstrução, conservação ou afastamento."},{id:"sp2",text:"Válvulas de controle, manômetros, alarmes e identificação estão acessíveis e em condição aparente adequada?",finding:"As válvulas de controle, os manômetros, os alarmes ou a identificação dos chuveiros automáticos apresentam inadequações de acesso ou condição aparente."},{id:"sp3",text:"Casa de bombas, alimentação e dispositivos de supervisão/alarme operam conforme projeto?",finding:"A casa de bombas, a alimentação ou os dispositivos de supervisão ou alarme dos chuveiros automáticos operam em desacordo com o projeto."},{id:"sp4",text:"Laudos de funcionamento e documentos técnicos exigíveis foram apresentados?",finding:"Há laudos de funcionamento ou documentos técnicos exigíveis dos chuveiros automáticos pendentes de apresentação."}]},
 {id:"acesso",title:"Acesso de Viatura até a Edificação",it:"IT 04 · Acesso de viaturas",summary:"Verificar se os acessos e áreas de aproximação previstos permanecem livres e utilizáveis pelos veículos de emergência.",items:[{id:"av1",text:"Acesso externo e vias internas indicadas no PSCIP estão desobstruídos?",finding:"Há obstrução no acesso externo ou nas vias internas previstas para viaturas."},{id:"av2",text:"Portões, cancelas, controles de acesso e dispositivos de abertura permitem a entrada prevista?",finding:"Os portões, as cancelas, os controles de acesso ou os dispositivos de abertura comprometem a entrada prevista para viaturas."},{id:"av3",text:"Largura, altura livre, raios de curva e capacidade de suporte aparentam compatibilidade com o projeto?",finding:"As dimensões, a geometria ou a capacidade de suporte do acesso de viaturas divergem do projeto."},{id:"av4",text:"Áreas de manobra, aproximação e operação junto à edificação permanecem livres?",finding:"Há obstrução nas áreas destinadas à manobra, aproximação ou operação de viaturas."}]},
 {id:"estrutural",title:"Segurança Estrutural das Edificações",it:"IT 06 · Segurança estrutural das edificações",summary:"Conferir elementos documentais e alterações observáveis; resistência ao fogo não é aferida apenas por inspeção visual.",items:[{id:"se1",text:"Há alterações, danos, intervenções ou usos que possam comprometer elementos estruturais previstos?",finding:"Foram constatadas alterações, danos, intervenções ou usos com potencial de comprometer os elementos estruturais previstos."},{id:"se2",text:"Documentos/atestados de resistência ao fogo e responsabilidade técnica estão apresentados quando exigidos?",finding:"Há documentos exigíveis de resistência ao fogo ou de responsabilidade técnica pendentes de apresentação."},{id:"se3",text:"Proteções passivas aparentes (revestimentos, encapsulamentos) permanecem íntegras e sem remoções visíveis?",finding:"As proteções passivas aparentes apresentam perda de integridade ou remoções visíveis."}]},
 {id:"plano",title:"Plano de Intervenção",it:"IT 11 · Plano de intervenção de incêndio",summary:"Verificar existência, atualização, disponibilidade e compatibilidade com a edificação e seus riscos.",items:[{id:"pi1",text:"Plano de intervenção está disponível no local e acessível à equipe responsável?",finding:"O plano de intervenção está indisponível no local ou inacessível à equipe responsável."},{id:"pi2",text:"Identifica acessos, riscos, medidas, registros de corte e recursos de combate relevantes?",finding:"O plano de intervenção apresenta lacunas na identificação dos acessos, riscos, medidas, registros de corte ou recursos de combate."},{id:"pi3",text:"Responsáveis e contatos estão atualizados e coerentes com a edificação?",finding:"Os responsáveis ou os contatos do plano de intervenção estão desatualizados ou incompatíveis com a edificação."}]},
 {id:"cmar",title:"Controle de Materiais de Acabamento e Revestimento",it:"IT 38 · Controle de materiais de acabamento e revestimento",summary:"Confrontar materiais e documentação com a classificação e os ambientes indicados no PSCIP.",items:[{id:"cm1",text:"Declaração/atestado de CMAR e responsabilidade técnica foram apresentados quando exigidos?",finding:"Há documentação exigível de CMAR ou de responsabilidade técnica pendente de apresentação."},{id:"cm2",text:"Materiais aparentes de piso, parede, teto e revestimento correspondem ao especificado para os ambientes?",finding:"Os materiais aparentes de acabamento ou revestimento divergem dos especificados para os ambientes."},{id:"cm3",text:"Há alterações de acabamento que indiquem divergência em relação ao PSCIP ou à documentação?",finding:"Foram constatadas alterações de acabamento que indicam divergência em relação ao PSCIP ou à documentação."}]},
 {id:"fumaca",title:"Controle de Fumaça",it:"IT 41 · Controle de fumaça",summary:"Verificar sistemas naturais ou mecânicos conforme projeto, com acionamento/testes seguros e documentados.",items:[{id:"cf1",text:"Aberturas, exaustores, venezianas, dutos e dampers estão livres e sem danos aparentes?",finding:"Os componentes de controle de fumaça apresentam obstruções ou danos aparentes."},{id:"cf2",text:"Acionamento manual/automático e comandos estão identificados e acessíveis?",finding:"Os acionamentos ou comandos do controle de fumaça apresentam inadequação de identificação ou acesso."},{id:"cf3",text:"Alimentação, ventiladores, sensores e intertravamentos operam conforme teste previsto?",finding:"A alimentação, os ventiladores, os sensores ou os intertravamentos do controle de fumaça apresentaram funcionamento em desacordo com o teste previsto."},{id:"cf4",text:"Laudos de funcionamento e documentos técnicos exigidos estão disponíveis?",finding:"Há laudos de funcionamento ou documentos técnicos exigíveis do controle de fumaça indisponíveis."}]},
 {id:"espuma",title:"Sistema de Proteção por Espuma",it:"IT 25 · Líquidos ou gases combustíveis e inflamáveis · norma específica do PSCIP",summary:"Aplicar somente quando previsto para o risco; conferir componentes, agente extintor e documentação conforme projeto.",items:[{id:"es1",text:"Proporcionadores, câmaras, esguichos, linhas e válvulas correspondem ao arranjo aprovado?",finding:"Os componentes do sistema de proteção por espuma divergem do arranjo aprovado."},{id:"es2",text:"Agente gerador de espuma está disponível, identificado, dentro das condições de uso e compatível com o sistema?",finding:"O agente gerador de espuma apresenta inadequação de disponibilidade, identificação, condição de uso ou compatibilidade."},{id:"es3",text:"Acionamento, abastecimento, acesso e sinalização estão disponíveis e desobstruídos?",finding:"O acionamento, o abastecimento, o acesso ou a sinalização do sistema de espuma apresenta indisponibilidade ou obstrução."},{id:"es4",text:"Ensaios e laudos de funcionamento exigíveis foram apresentados?",finding:"Há ensaios ou laudos de funcionamento exigíveis do sistema de espuma pendentes de apresentação."}],riskIds:["liquidos_inflamaveis"]},
 {id:"gases",title:"Sistema Fixo de Gases para Combate a Incêndios",it:"IT específica do sistema e memorial aprovado",summary:"Verificar integridade, sinalização, comandos e documentação sem realizar descarga do agente durante vistoria comum.",items:[{id:"gas1",text:"Cilindros, tubulações, difusores e dispositivos de disparo estão íntegros, identificados e protegidos?",finding:"Os cilindros, as tubulações, os difusores ou os dispositivos de disparo apresentam inadequação de integridade, identificação ou proteção."},{id:"gas2",text:"Central de comando, alarmes, temporização, acionamento manual e intertravamentos estão disponíveis?",finding:"Há comandos, alarmes, temporização, acionamentos ou intertravamentos indisponíveis no sistema fixo de gases."},{id:"gas3",text:"Sinalização de risco, abandono e bloqueio de acesso está visível nos locais previstos?",finding:"A sinalização de risco, abandono ou bloqueio de acesso está ausente ou sem visibilidade adequada nos locais previstos."},{id:"gas4",text:"Laudo de funcionamento e responsabilidade técnica estão apresentados quando exigidos?",finding:"Há laudo de funcionamento ou documento de responsabilidade técnica exigível do sistema fixo de gases pendente de apresentação."}]},
 {id:"resfriamento",title:"Sistema de Resfriamento para Líquidos e Gases Inflamáveis e Combustíveis",it:"IT específica do risco (ex.: IT 23 para GLP) e PSCIP",summary:"Aplicar a verificação correspondente ao agente, risco e sistema aprovado; os parâmetros variam conforme a instalação.",items:[{id:"re1",text:"Linhas, aspersores, canhões monitores, válvulas e pontos de acionamento correspondem ao projeto?",finding:"As linhas, os aspersores, os canhões monitores, as válvulas ou os acionamentos do sistema de resfriamento divergem do projeto."},{id:"re2",text:"Acesso aos dispositivos e área de operação permanecem livres e sinalizados?",finding:"Há inadequação de acesso, desobstrução ou sinalização na área de operação do sistema de resfriamento."},{id:"re3",text:"Fonte de água, bomba e controles apresentam funcionamento compatível com o procedimento de teste previsto?",finding:"A fonte de água, a bomba ou os controles do sistema de resfriamento apresentaram desempenho em desacordo com o teste previsto."},{id:"re4",text:"Resultados e documentos de ensaio estão registrados conforme exigência específica?",finding:"Os resultados ou documentos de ensaio do sistema de resfriamento não estão registrados conforme a exigência aplicável."}],riskIds:["liquidos_inflamaveis"]},
 {id:"elevador",title:"Elevador de Emergência",it:"IT específica indicada no PSCIP",summary:"Conferir as condições e os documentos exigidos para o elevador de emergência previsto no PSCIP.",items:[{id:"em1",text:"Identificação, acesso, alimentação de emergência e condições de operação correspondem ao PSCIP?",finding:"A identificação, o acesso, a alimentação de emergência ou a operação do elevador de emergência diverge do PSCIP."},{id:"em2",text:"Comandos, sinalização e procedimentos específicos estão disponíveis e em condições de uso?",finding:"Os comandos, a sinalização ou os procedimentos do elevador de emergência apresentam indisponibilidade ou condição inadequada de uso."},{id:"em3",text:"Registros e documentos de manutenção exigidos estão disponíveis?",finding:"Há registros ou documentos de manutenção exigíveis do elevador de emergência indisponíveis."}],riskIds:["elevador_emergencia"]},
];
const complementaryMeasures: Measure[] = [
 {id:"coluna_seca",title:"Coluna Seca (Hidrante)",it:"PSCIP aprovado · requisitos aplicáveis ao sistema",summary:"Conferir os componentes e os pontos de utilização previstos para a coluna seca.",items:[{id:"cs1",text:"Pontos de recalque, válvulas, conexões e tampões estão identificados, acessíveis e íntegros?",finding:"Os componentes da coluna seca apresentam inadequação de identificação, acesso ou integridade."},{id:"cs2",text:"A sinalização e a localização dos pontos correspondem ao PSCIP?",finding:"A sinalização ou a localização dos pontos da coluna seca diverge do PSCIP."},{id:"cs3",text:"Há registro de ensaio ou manutenção quando exigido para o sistema?",finding:"O registro exigível de ensaio ou manutenção da coluna seca está indisponível."}]},
 {id:"deteccao",title:"Detecção de Incêndio",it:"IT 14 · Sistema de detecção de incêndio",summary:"Verificar dispositivos, cobertura e funcionamento conforme o projeto aprovado.",items:[{id:"det1",text:"Detectores e dispositivos estão nos pontos previstos, íntegros e sem obstrução?",finding:"A instalação, a integridade ou a desobstrução dos detectores está em desacordo com o previsto."},{id:"det2",text:"O teste dos dispositivos indica condição compatível na central de detecção?",finding:"O teste dos dispositivos apresentou indicação incompatível na central de detecção."},{id:"det3",text:"Central, alimentação e sinais de falha estão em condição operacional?",finding:"A central, a alimentação ou a indicação de falhas do sistema de detecção apresenta condição operacional inadequada."},{id:"det4",text:"Registros de comissionamento e manutenção exigíveis estão disponíveis?",finding:"Há registros exigíveis de comissionamento ou manutenção do sistema de detecção indisponíveis."}]},
 {id:"escada_pressurizada",title:"Escada Pressurizada",it:"IT específica indicada no PSCIP",summary:"Conferir os componentes e a operação da solução de pressurização conforme o PSCIP.",items:[{id:"ep1",text:"Ventiladores, entradas de ar, dutos e dispositivos de controle estão íntegros e desobstruídos?",finding:"Os ventiladores, as entradas de ar, os dutos ou os controles da pressurização apresentam danos ou obstruções."},{id:"ep2",text:"Comandos, alimentação, sensores e sinalização correspondem ao sistema aprovado?",finding:"Os comandos, a alimentação, os sensores ou a sinalização da pressurização divergem do sistema aprovado."},{id:"ep3",text:"O funcionamento foi demonstrado pelo procedimento previsto e em condição segura?",finding:"O funcionamento da pressurização não foi demonstrado nas condições ou pelo procedimento previsto."},{id:"ep4",text:"Registros de ensaio e manutenção exigíveis estão disponíveis?",finding:"Há registros exigíveis de ensaio ou manutenção da pressurização indisponíveis."}],riskIds:["escada_pressurizada"]},
 {id:"separacao",title:"Separação entre Edificações e Áreas de Risco",it:"PSCIP aprovado · requisitos aplicáveis à separação",summary:"Conferir a configuração e as condições de separação previstas entre edificações e áreas de risco.",items:[{id:"sep1",text:"A configuração observada mantém a separação indicada no PSCIP?",finding:"A configuração observada diverge da separação entre edificações ou áreas de risco indicada no PSCIP."},{id:"sep2",text:"Aberturas, ocupações, armazenamento ou intervenções posteriores alteraram a condição aprovada?",finding:"Foram constatadas intervenções ou mudanças de condição que alteram a separação aprovada entre edificações ou áreas de risco."},{id:"sep3",text:"Elementos de proteção e documentação específica permanecem disponíveis quando previstos?",finding:"Há elementos de proteção ou documentos previstos para a separação entre edificações ou áreas de risco indisponíveis."}]},
 ...[
  ["pet_ambulancia","Exigência complementar para PET - Ambulância","O acesso e o espaço destinado à ambulância correspondem ao previsto para o evento?","O acesso ou o espaço destinado à ambulância diverge do previsto para o evento."],
  ["pet_aviso","Exigência complementar para PET - Aviso de segurança","Avisos e orientações de segurança previstos estão instalados e visíveis?","Os avisos ou as orientações de segurança previstos para o evento estão ausentes ou sem visibilidade adequada."],
  ["pet_barreira","Exigência complementar para PET - Barreira Antiesmagamento","A barreira antiesmagamento está instalada, íntegra e posicionada conforme a solução aprovada?","A instalação, a integridade ou o posicionamento da barreira antiesmagamento diverge da solução aprovada."],
  ["pet_entrada","Exigência complementar para PET - Controle de Entrada","O controle de entrada está implantado e compatível com as condições aprovadas para o evento?","O controle de entrada está ausente ou incompatível com as condições aprovadas para o evento."],
  ["pet_corredor","Exigência complementar para PET - Corredor de Segurança","O corredor de segurança está demarcado, contínuo e desobstruído?","O corredor de segurança apresenta inadequação de demarcação, continuidade ou desobstrução."],
  ["pet_dea","Exigência complementar para PET - Desfibrilador Automático (DEA)","O DEA previsto está disponível, acessível, identificado e com seus componentes em condição de uso?","O desfibrilador automático apresenta inadequação de disponibilidade, acesso, identificação ou condição de uso."],
  ["pet_medico","Exigência complementar para PET - Posto Médico","O posto médico está instalado no local e com as condições previstas para o evento?","A instalação ou as condições do posto médico divergem do previsto para o evento."],
  ["pet_setorizacao","Exigência complementar para PET - Setorização de Público","A setorização do público corresponde ao plano aprovado e mantém circulações e acessos desobstruídos?","A setorização do público, as circulações ou os acessos divergem do plano aprovado para o evento."],
 ].map(([id,title,question,finding])=>({id,title,it:"Exigência complementar do PET · documentação aprovada para o evento",summary:"Conferir a exigência complementar indicada no processo do evento e sua implantação conforme a documentação aprovada.",items:[{id:`${id}_1`,text:question,finding},{id:`${id}_2`,text:"A medida está sinalizada, acessível e mantida em condição compatível com a documentação aprovada?",finding:`A sinalização, o acesso ou a condição de uso da medida está em desacordo com o PET (${title.split(" - ")[1]}).`}]} as Measure)),
];
const measures: Measure[] = [...baseMeasures.filter(m=>m.id!=="especial"),...complementaryMeasures].sort((a,b)=>a.title.localeCompare(b.title,"pt-BR",{sensitivity:"base"}));
const securityMeasures=measures.filter(m=>!m.riskOnly);
const risks: SpecialRisk[] = [
 {id:"silos",title:"Armazenagem em Silos"},
 {id:"liquidos_inflamaveis",title:"Armazenamento de líquidos inflamáveis/ combustíveis"},
 {id:"coberturas",title:"Coberturas de sapé, piaçava e similares"},
 {id:"cozinhas",title:"Cozinhas Profissionais"},
 {id:"historicas",title:"Edificações Históricas"},
 {id:"elevador_emergencia",title:"Elevador de Emergência"},
 {id:"escada_pressurizada",title:"Escada Pressurizada"},
 {id:"explosivos",title:"Explosivos (Fogos de artifícios e explosivos em geral)"},
 {id:"gas_liquefeito",title:"Gás Liquefeito de Petróleo"},
 {id:"gas_natural",title:"Gás Natural"},
 {id:"glp_sem_gas_encanado",title:"GLP (Armazenamento sem gás encanado)"},
 {id:"gmg_outro",title:"Grupo Gerador de Energia (GMG) (NÃO utilizado para o suprimento de energia dos sistemas preventivos)"},
 {id:"gmg_preventivo",title:"Grupo Gerador de Energia (GMG) (Quando destinado ao suprimento de energia para sistemas preventivos)"},
 {id:"heliponto",title:"Heliponto ou heliporto"},
 {id:"fotovoltaica",title:"Instalação fotovoltaica"},
 {id:"radioativas",title:"Instalações radioativas (qualquer fonte), nucleares ou radiografia industrial"},
 {id:"oxigenio",title:"Oxigênio medicinal"},
 {id:"produtos_perigosos",title:"Produção, manipulação ou armazenamento de produtos perigosos"},
 {id:"saves",title:"Sistema(s) de Alimentação de Veículos Elétricos (SAVEs)"},
 {id:"subestacao",title:"Subestação de energia"},
 {id:"caldeira",title:"Vaso sob pressão (caldeira)"},
 {id:"compressor",title:"Vaso sob pressão (compressor)"},
].sort((a,b)=>a.title.localeCompare(b.title,"pt-BR",{sensitivity:"base"}));
const processTypes = {
  Liberacao: ["PT", "PTS", "PET"],
  Fiscalizacao: ["PT", "PTD", "PTS", "PET"],
};
type Stage = "preparar" | "vistoriar" | "relatorio";
const stages = [
  { id: "preparar", label: "Preparar", icon: SlidersHorizontal },
  { id: "vistoriar", label: "Vistoriar", icon: ClipboardList },
  { id: "relatorio", label: "Relatório", icon: FileText },
] as const;

const fieldClass = "mt-1.5 min-h-11 w-full rounded-lg border border-slate-300 bg-card px-3 py-2 text-base text-slate-900";
const labelClass = "block text-sm font-semibold text-slate-700";
const actionClass = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-card px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50";
const primaryClass = "inline-flex min-h-11 items-center justify-center rounded-lg bg-panel-brand px-4 py-2 text-sm font-bold text-white hover:bg-panel-brand-hover disabled:opacity-50";
const statusOptions: Exclude<Status, "Pendente">[] = ["Conforme", "Não conforme", "Não verificado", "Não se aplica"];
const selectedStatusStyles: Record<Exclude<Status, "Pendente">, string> = {
  "Conforme": "border-emerald-700 bg-emerald-100 text-emerald-900",
  "Não conforme": "border-red-700 bg-red-100 text-red-900",
  "Não verificado": "border-amber-700 bg-amber-100 text-amber-900",
  "Não se aplica": "border-slate-600 bg-slate-200 text-slate-900",
};

function normalize(value: string) {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").trim().toLocaleLowerCase("pt-BR");
}

function SelectionGroup({ title, options, selected, onToggle, otherLabel, other, onOtherChange }: {
  title: string;
  options: { id: string; title: string }[];
  selected: string[];
  onToggle: (id: string) => void;
  otherLabel: string;
  other: string;
  onOtherChange: (value: string) => void;
}) {
  const [query, setQuery] = useState("");
  const visible = options.filter((option) => normalize(option.title).includes(normalize(query)));

  return (
    <details className="rounded-xl border border-slate-200 bg-card">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-bold [&::-webkit-details-marker]:hidden">
        <span>{title}</span>
        <span className="flex shrink-0 items-center gap-2">
          <span className="rounded-full bg-orange-50 px-2.5 py-0.5 text-sm text-panel-accent" aria-label={`${selected.length} selecionados`}>{selected.length}</span>
          <ChevronDown className="size-4" aria-hidden="true" />
        </span>
      </summary>
      <div className="space-y-3 border-t border-slate-100 p-3 sm:p-4">
        <input type="search" aria-label={`Buscar em ${title.toLowerCase()}`} placeholder="Buscar na lista" value={query} onChange={(event) => setQuery(event.target.value)} className={fieldClass} />
        <div className="grid gap-2 lg:grid-cols-2">
          {visible.map((option) => {
            const checked = selected.includes(option.id);
            return (
              <label key={option.id} className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm font-medium ${checked ? "border-orange-300 bg-orange-50 text-panel-accent" : "border-slate-200 bg-card text-slate-800"}`}>
                <input type="checkbox" checked={checked} onChange={() => onToggle(option.id)} className="size-5 shrink-0 accent-[#a84d0c]" />
                <span>{option.title}</span>
              </label>
            );
          })}
        </div>
        {visible.length === 0 && <p role="status" className="text-sm text-slate-600">Nenhum resultado.</p>}
        <label className={labelClass}>{otherLabel}
          <textarea rows={2} value={other} onChange={(event) => onOtherChange(event.target.value)} className={fieldClass} />
        </label>
      </div>
    </details>
  );
}

function initialStatuses(){return Object.fromEntries(measures.flatMap(m=>m.items.map(i=>[i.id,"Pendente"]))) as Record<string,Status>}
export default function GuidePage(){
 const [stage, setStage] = useState<Stage>("preparar");
 const [tab,setTab]=useState<"Liberacao"|"Fiscalizacao">("Liberacao");
 const [process,setProcess]=useState(""); const [processType,setProcessType]=useState("PT"); const [area,setArea]=useState(""); const [occupancy,setOccupancy]=useState(""); const [address,setAddress]=useState(""); const [measuresSelected,setMeasuresSelected]=useState<string[]>([]); const [risksSelected,setRisksSelected]=useState<string[]>([]);
 const [otherMeasures,setOtherMeasures]=useState(""); const [otherRisks,setOtherRisks]=useState(""); const [special,setSpecial]=useState(""); const [search,setSearch]=useState(""); const [statuses,setStatuses]=useState<Record<string,Status>>(initialStatuses); const [notes,setNotes]=useState<Record<string,string>>({}); const [collapsed,setCollapsed]=useState<string[]>([]);
 const activeGuides=useMemo(()=>measures.filter(m=>measuresSelected.includes(m.id)||m.riskIds?.some(id=>risksSelected.includes(id))),[measuresSelected,risksSelected]);
 const shown = activeGuides.filter((measure) => normalize(`${measure.title} ${measure.it}`).includes(normalize(search)));
 const allItems = activeGuides.flatMap(measure => measure.items);
 const done = allItems.filter(item => statuses[item.id] !== "Pendente").length;
 const nonconformities = allItems.filter(item => statuses[item.id] === "Não conforme");
 const fails = nonconformities.length;
 const generatedOpinion = nonconformities.map(item => {
  const note = notes[item.id]?.trim().replace(/\s+/g, " ");
  return `• ${item.finding}${note ? ` — ${note}` : ""}`;
 }).join("\n");
 const [opinion, setOpinion] = useState<{ source: string; value: string } | null>(null);
 const editedOpinion = opinion?.source === generatedOpinion ? opinion.value : null;
 const opinionText = editedOpinion ?? generatedOpinion;
 const emptyReport = "Nenhuma inconformidade registrada.";
 const inspectionLabel = tab === "Liberacao" ? "Liberação" : "Fiscalização";
 const setStatus = (id: string, value: Status) => setStatuses((current) => ({ ...current, [id]: value }));

 function changeInspectionType(next: keyof typeof processTypes) {
  setTab(next);
  if (!processTypes[next].includes(processType)) setProcessType("PT");
 }

 function changeStage(next: Stage) {
  setStage(next);
  window.scrollTo({ top: 0 });
 }

 function toggleMeasure(id: string) {
  setMeasuresSelected((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
 }

 function toggleRisk(id: string) {
  setRisksSelected((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
 }

 function reset() {
  setStatuses(initialStatuses());
  setNotes({});
  setProcess("");
  setProcessType("PT");
  setArea("");
  setOccupancy("");
  setAddress("");
  setSpecial("");
  setOtherMeasures("");
  setOtherRisks("");
  setMeasuresSelected([]);
  setRisksSelected([]);
  setOpinion(null);
  setSearch("");
  setCollapsed([]);
  changeStage("preparar");
 }

 function exportText() {
  const url = URL.createObjectURL(new Blob([reportLines.join("\n")], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `guia-vistoria-${process || "rascunho"}.txt`;
  link.click();
  URL.revokeObjectURL(url);
 }

 const identification = [
  `Processo: ${process || "—"} | Tipo: ${processType} | Área: ${area || "—"} m²`,
  `Ocupação: ${occupancy || "—"} | Endereço: ${address || "—"}`,
 ];
 const reportLines = [
  `GUIA DE VISTORIA — ${inspectionLabel.toUpperCase()}`, "", ...identification, "",
  "Inconformidades", opinionText.trim() || emptyReport,
 ];

 return (
  <main className="min-h-screen bg-background text-foreground print:min-h-0 print:bg-card">
   <div className="flex min-h-screen flex-col print:hidden">
    <SiteHeader title="Guia de Vistoria" />
    <div className="mx-auto w-full max-w-5xl flex-1 space-y-3 px-3 py-3 sm:px-6 sm:py-5">
     <div className="sticky top-0 z-20 rounded-xl border border-slate-200 bg-card p-1.5 shadow-sm">
      <nav aria-label="Etapas da vistoria" className="grid grid-cols-3 gap-1">
       {stages.map(({ id, label, icon: Icon }) => (
        <button key={id} type="button" aria-current={stage === id ? "step" : undefined} onClick={() => changeStage(id)} className={`flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-1 text-sm font-bold ${stage === id ? "bg-orange-100 text-panel-accent" : "text-slate-700 hover:bg-slate-50"}`}>
         <Icon className="hidden size-4 min-[360px]:block" aria-hidden="true" />{label}
        </button>
       ))}
      </nav>
      {stage === "vistoriar" && (
       <div className="flex justify-between gap-2 px-2 pb-1 pt-2 text-sm font-semibold text-slate-700" role="status">
        <span>{done} de {allItems.length} registrados</span>
        {fails > 0 && <span className="text-red-800">{fails} não conforme{fails === 1 ? "" : "s"}</span>}
       </div>
      )}
     </div>

     {stage === "preparar" && <>
      <section className="rounded-xl border border-slate-200 bg-card p-4">
       <h2 className="mb-3 text-base font-bold">Identificação do processo</h2>
       <div className="mb-4 grid grid-cols-2 gap-2" role="group" aria-label="Tipo de vistoria">
        {(["Liberacao", "Fiscalizacao"] as const).map((type) => (
         <button key={type} type="button" aria-pressed={tab === type} onClick={() => changeInspectionType(type)} className={`min-h-11 rounded-lg border px-2 text-sm font-bold ${tab === type ? "border-orange-300 bg-orange-50 text-panel-accent" : "border-slate-300 text-slate-700"}`}>
          {type === "Liberacao" ? "Liberação" : "Fiscalização"}
         </button>
        ))}
       </div>
       <div className="grid grid-cols-2 gap-3">
        <label className={`col-span-2 ${labelClass}`}>Número do processo
         <input value={process} onChange={(event) => setProcess(event.target.value)} placeholder="Ex.: PRJ2026…" className={fieldClass} />
        </label>
        <label className={labelClass}>Tipo de processo
         <select value={processType} onChange={(event) => setProcessType(event.target.value)} className={fieldClass}>{processTypes[tab].map((type) => <option key={type}>{type}</option>)}</select>
        </label>
        <label className={labelClass}>Área construída (m²)
         <input type="number" min="0" step="any" inputMode="decimal" value={area} onChange={(event) => setArea(event.target.value)} className={fieldClass} />
        </label>
        <label className={`col-span-2 ${labelClass}`}>Ocupação / divisão
         <input value={occupancy} onChange={(event) => setOccupancy(event.target.value)} placeholder="Ex.: C-2 / D-1" className={fieldClass} />
        </label>
        <label className={`col-span-2 ${labelClass}`}>Edificação / endereço
         <input value={address} onChange={(event) => setAddress(event.target.value)} className={fieldClass} />
        </label>
       </div>
      </section>
      <SelectionGroup title="Medidas de segurança" options={securityMeasures} selected={measuresSelected} onToggle={toggleMeasure} otherLabel="Outras medidas de segurança" other={otherMeasures} onOtherChange={setOtherMeasures} />
      <SelectionGroup title="Riscos especiais" options={risks} selected={risksSelected} onToggle={toggleRisk} otherLabel="Outros riscos especiais" other={otherRisks} onOtherChange={setOtherRisks} />
      <label className={`rounded-xl border border-slate-200 bg-card p-4 ${labelClass}`}>Observações da vistoria
       <textarea rows={2} value={special} onChange={(event) => setSpecial(event.target.value)} className={fieldClass} />
      </label>
      <button type="button" onClick={() => changeStage("vistoriar")} disabled={activeGuides.length === 0} className={`w-full sm:w-auto ${primaryClass}`}>Abrir lista de verificação</button>
     </>}

     {stage === "vistoriar" && <>
      {activeGuides.length === 0 ? (
       <div className="rounded-xl border border-slate-200 bg-card p-4">
        <p className="mb-3 text-sm text-slate-700">Selecione uma medida ou um risco com lista de verificação.</p>
        <button type="button" onClick={() => changeStage("preparar")} className={primaryClass}>Selecionar medidas e riscos</button>
       </div>
      ) : <>
       <input type="search" aria-label="Filtrar lista de verificação" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Filtrar medidas" className={fieldClass} />
       {shown.map((measure) => {
        const isCollapsed = collapsed.includes(measure.id);
        const marked = measure.items.filter((item) => statuses[item.id] !== "Pendente").length;
        return (
         <article key={measure.id} className="overflow-hidden rounded-xl border border-slate-200 bg-card">
          <button type="button" aria-expanded={!isCollapsed} aria-controls={`checklist-${measure.id}`} onClick={() => setCollapsed((current) => isCollapsed ? current.filter((id) => id !== measure.id) : [...current, measure.id])} className="flex min-h-12 w-full items-center justify-between gap-3 bg-orange-50 px-3 py-3 text-left sm:px-4">
           <span className="min-w-0"><strong className="block text-base text-panel-accent">{measure.title}</strong><span className="block text-sm text-slate-700">{measure.it}</span></span>
           <span className="flex shrink-0 items-center gap-1.5 text-sm font-bold text-panel-accent">{marked}/{measure.items.length}<ChevronDown className={`size-4 ${isCollapsed ? "-rotate-90" : ""}`} aria-hidden="true" /></span>
          </button>
          <div id={`checklist-${measure.id}`} hidden={isCollapsed} className="divide-y divide-slate-200">
           <details className="px-3 sm:px-4">
            <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-semibold text-panel-accent">Orientação técnica</summary>
            <p className="pb-3 text-sm leading-relaxed text-slate-700">{measure.summary}</p>
           </details>
           {measure.items.map((item) => (
            <div key={item.id} className="space-y-2.5 p-3 sm:p-4">
             <p id={`question-${item.id}`} className="text-base font-semibold leading-snug">{item.text}</p>
             {item.note && <p className="text-sm text-amber-900">{item.note}</p>}
             <div role="group" aria-labelledby={`question-${item.id}`} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {statusOptions.map((value) => (
               <button key={value} type="button" aria-pressed={statuses[item.id] === value} onClick={() => setStatus(item.id, statuses[item.id] === value ? "Pendente" : value)} className={`min-h-11 rounded-lg border px-1.5 py-2 text-sm font-semibold ${statuses[item.id] === value ? selectedStatusStyles[value] : "border-slate-300 bg-card text-slate-700"}`}>{value}</button>
              ))}
             </div>
             <details open={statuses[item.id] === "Não conforme" || undefined}>
              <summary className="min-h-11 cursor-pointer py-2.5 text-sm font-semibold text-panel-accent">{notes[item.id] ? "Editar observação" : "Adicionar observação"}</summary>
              <textarea rows={2} aria-label={`Observação: ${item.text}`} value={notes[item.id] || ""} onChange={(event) => setNotes((current) => ({ ...current, [item.id]: event.target.value }))} placeholder="Observação, valor aferido ou localização" className={fieldClass} />
             </details>
            </div>
           ))}
          </div>
         </article>
        );
       })}
       {shown.length === 0 && <p role="status" className="rounded-xl border border-slate-200 bg-card p-4 text-sm text-slate-700">Nenhuma medida corresponde ao filtro.</p>}
       <button type="button" onClick={() => changeStage("relatorio")} className={`w-full sm:w-auto ${primaryClass}`}>Abrir relatório</button>
      </>}
     </>}

     {stage === "relatorio" && (
      <section className="space-y-3 rounded-xl border border-slate-200 bg-card p-4">
       <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold">Inconformidades</h2>
        <span className="text-sm font-semibold text-slate-700">{fails} inconformidade{fails === 1 ? "" : "s"}</span>
       </div>
       <textarea aria-label="Relatório de inconformidades editável" value={opinionText} onChange={(event) => setOpinion({ source: generatedOpinion, value: event.target.value })} placeholder={emptyReport} rows={8} className={fieldClass} />
       {editedOpinion !== null && <button type="button" onClick={() => setOpinion(null)} className={actionClass}>Recriar rascunho local</button>}
       <div className="grid gap-2 sm:flex sm:flex-wrap">
        <button type="button" onClick={() => window.print()} className={actionClass}><Printer className="size-4" /> Imprimir / salvar PDF</button>
        <button type="button" onClick={exportText} className={actionClass}><Download className="size-4" /> Exportar relatório</button>
        <button type="button" onClick={() => { if (window.confirm("Limpar todos os dados e marcações deste roteiro?")) reset(); }} className={actionClass}><RotateCcw className="size-4" /> Limpar roteiro</button>
       </div>
      </section>
     )}
    </div>
    <SiteFooter />
   </div>
   <section className="hidden print:block print:p-6">
    <h1 className="mb-4 text-xl font-bold">Guia de Vistoria · {inspectionLabel}</h1>
    <div className="space-y-1 text-sm">{identification.map((line) => <p key={line}>{line}</p>)}</div>
    <h2 className="mt-5 font-bold">Inconformidades</h2>
    <pre className="mt-2 whitespace-pre-wrap break-words font-sans text-sm">{opinionText.trim() || emptyReport}</pre>
   </section>
  </main>
 );
}
