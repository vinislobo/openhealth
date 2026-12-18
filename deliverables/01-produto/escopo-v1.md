# Open Health — Escopo do protótipo v1

**Data:** 18/12/2026 · **Dono:** PM · **Revisão:** Designer, Eng · **Status:** aprovado pelo fundador em 18/12/2026 (D26)
**Fonte:** escopo enviado pelo fundador em 18/12/2026, após teste do wireframe. Este documento **substitui** o Product Plan v0.2 como fonte de escopo. A pesquisa (F1/F2) e a regra de usar só dados fictícios continuam valendo.

## 1. Decisões desta rodada

| ID | Decisão | Substitui |
|---|---|---|
| D19 | Escopo v1 substitui o PRD/wireframe do Product Plan v0.2 | D06, D16 |
| D20 | Profundidade: jornada principal funcional; demais telas navegáveis com dados fictícios | — |
| D21 | Painel financeiro do profissional enxuto: faturamento do mês, particular × convênio, a receber, 1 gráfico | — |
| D22 | Médico vinculado por QR/token **lê e anota**; anotações sincronizam para o paciente; o médico nunca edita o histórico | RB05 (parcial) |
| D23 | Conselheiro de IA, transcrição e leitura de receita são **simulados com roteiro**, sem enviar nenhum dado a serviço externo | D07 (parcial) |
| D24 | Login/cadastro e integrações (Google Agenda, Outlook, notificações) simulados, sem autenticação real | D16 (parcial) |
| D25 | Carteira de emergência entra no escopo como tela funcional (base: RF09 e H6 do plano v0.2) | Decisão do plano v0.2 de deixar a carteira fora |

## 2. Narrativa da demo (jornada principal, funcional)

Caso fictício **Marina Exemplo, 38 anos**, que está tratando hipotireoidismo com endocrinologista (reaproveita a D13).

1. **Landing:** entende a proposta de valor e cria a conta (nome, e-mail e senha simulados).
2. **Painel:** o tratamento ativo aparece primeiro, com nº de consultas, última visita, evolução, medicação e exames do tratamento. Logo abaixo, a próxima consulta na agenda.
3. **Nova consulta por foto da receita:** a IA simulada preenche especialidade, profissional, registro, data e clínica. **Um campo vem errado de propósito** e Marina corrige antes de salvar.
4. **Associa** um pedido de exame (TSH) e um encaminhamento (nutrição). O pedido de exame vai para o módulo de exames.
5. **Histórico:** consultas e exames ficam separados. Os exames aparecem em linha do tempo, e o **TSH mostra um gráfico de evolução** com 4 medições.
6. **Vincula a médica** pela consulta, com QR code ou token.
7. **Visão da profissional:** a médica vê a consulta vinculada e os exames compartilhados, e escreve uma anotação.
8. De volta ao paciente, a **anotação aparece sincronizada**. Como há retorno marcado, Marina abre o **Conselheiro**, seu acompanhante inteligente. Ele monta perguntas para o retorno a partir da evolução do TSH e da receita. Por exemplo: "Meu TSH caiu, mas ainda me sinto cansada. Faz sentido rever a dose?"

## 3. Mapa de telas

F = funcional (formulário, estado e lógica) · N = navegável (dados fictícios, cliques levam ao lugar certo)

| # | Tela | Nível | Conteúdo-chave |
|---|---|---|---|
| 1 | Landing | F | Hero com proposta de valor, como funciona, funcionalidades, infográfico, parceiros (fictícios), espaços para banner/imagem, CTA de cadastro |
| 2 | Cadastro / entrar | F | Nome, e-mail, senha; escolher entre paciente e profissional; aviso de demo |
| 3 | Painel do paciente | F | Hierarquia por tema (tratamento ativo primeiro), resumo de consultas e exames em abas, agenda, botão "nova consulta", notificação do dia da consulta |
| 4 | Nova consulta | F | 4 modos de entrada: manual, foto da receita/prontuário, gravar consulta, enviar transcrição. Campos abaixo |
| 5 | Revisar dados extraídos | F | Campos sugeridos pela IA, campo errado sinalizado, corrigir e confirmar |
| 6 | Detalhe da consulta | F | Editar; anexar pedidos médicos, pedidos de exame e encaminhamentos; vincular médico (QR/token); anotações do médico |
| 7 | Conselheiro (acompanhante inteligente) | F | Chat roteirizado. Antes da consulta: perguntas personalizadas pelo contexto. Depois: explica as orientações registradas e lista o que levar ao médico. Limites visíveis |
| 8 | Histórico | F | Abas Consultas | Exames, alternando entre cards e linha do tempo, com filtros |
| 9 | Detalhe do exame | F | Evolução do mesmo exame em gráfico, faixa de referência do laudo, documento de origem |
| 10 | Perfil do paciente | N | Foto, nascimento/idade, patologias, alergias, medicamentos contínuos, endereço, peso, altura |
| 11 | Painel do profissional | N→F | Agenda do dia e próximos, botão de sincronizar agenda (simulado), pacientes com exames em andamento |
| 12 | Consulta (profissional) | F | Vincular paciente por QR/token, mesmos campos da consulta, ler e anotar |
| 13 | Perfil do profissional | N | Nome, foto, especialidade, tipo, registro (CRM, CRF…), vários locais de trabalho com tipo (clínica, hospital, remoto) |
| 14 | Painel financeiro | N | Faturamento do mês, particular × convênio, a receber, 1 gráfico |
| 15 | Carteira de emergência | F | Paciente escolhe o que entra (alergias, medicamentos contínuos, condições, tipo sanguíneo, contato de emergência), revisa data e origem de cada item, vê a prévia do cartão e o QR de acesso rápido, e pode desativar |

**Campos da consulta:** especialidade (lista), tipo de profissional (lista), nome do profissional, registro (opcional), clínica/hospital, endereço, data, informações adicionais.

## 4. Guardrails de saúde e confiança
- **Conselheiro, o "acompanhante inteligente":** é aquela pessoa que vai junto na consulta e estimula o paciente a fazer as boas perguntas que um leigo não saberia fazer.
  - **Antes da consulta:** sugere perguntas personalizadas com base no contexto (tratamento, exames recentes, receita, motivo do retorno).
  - **Depois da consulta:** ajuda a entender as orientações registradas e aponta o que ficou sem resposta, para o paciente levar ao médico.
  - **Limites:** não diagnostica, não altera dose e não interpreta exame como normal ou anormal. Quando o paciente traz uma dúvida clínica, o conselheiro a transforma em pergunta para o médico. Em sinais de urgência, orienta procurar atendimento ou ligar para o 192. Exibe sempre o aviso "não substitui orientação profissional".
- **IA de receita/transcrição:** tudo o que ela preenche fica como "sugerido" até o paciente confirmar. Nenhuma informação extraída vira dado verificado sem revisão (mantém RB06).
- **Carteira de emergência:** mostra só os campos escolhidos pelo paciente, nunca o histórico completo. Cada item tem data da última atualização e origem. Não afirma adequação clínica nem garante atendimento.
- **Gravação:** pede o consentimento das duas partes antes de gravar; na demo, o áudio não é capturado de verdade.
- **Selo "Demo · dados fictícios"** em todas as telas. "Não informado" nunca aparece como se fosse ausência de condição (RB07).
- Sem fotos de pessoas reais e sem marcas reais nos parceiros.

## 5. Fora do escopo (Won't)
Autenticação real, IA real, upload ou armazenamento real, integração real com agendas e prestadores, prescrição, diagnóstico, pagamentos.

## 6. Revisão cruzada

**Eng:**
- Viável em 1 dia como SPA estática com rotas por hash e estado em localStorage, com botão de reset.
- Gráficos em SVG próprio, sem lib externa pesada. QR code gerado localmente.
- **Maior risco é o volume:** 15 telas. Se faltar tempo, as telas 10, 13 e 14 continuam navegáveis com o mínimo. A carteira (15) reaproveita os dados do perfil (10), então o perfil precisa ter os dados mínimos preenchidos.

**Designer:**
- Nubank e Wise entram como referência de **atitude**: clareza, tom casual, interface limpa e confiante, linguagem jovem. Não vamos copiar cor, tipografia nem elementos de marca deles.
- Identidade própria, com 2 a 3 direções na fase 1.
- Banners ficam como placeholders bem marcados até você enviar as imagens.

## 7. Riscos para a banca
1. **Escopo sem evidência direta.** A área do profissional (agenda, financeiro) e o conselheiro não têm base na pesquisa, que ouviu 5 profissionais. Recomendo apresentar esses itens como visão de produto, deixando claro que são hipóteses, não como achados.
2. **Desfoque da proposta.** Com muitos módulos, a narrativa precisa manter o eixo da pesquisa: histórico disperso → reunido → útil na consulta. O roteiro da demo segue esse eixo.
3. **Validação.** O teste do wireframe foi feito pelo fundador; documentar como ele foi feito e o que mudou, para sustentar a revisão das decisões D06/D16.
