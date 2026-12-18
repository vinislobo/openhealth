# Workflow do time — Open Health

Time: **PM** (`product-manager`) · **Designer** (`product-designer`) · **Eng** (`software-engineer`)
Fundador = você. 🔒 = gate de aprovação obrigatório.

Ponto de partida: Produto (etapas 01–03) e wireframe (etapa 04) já aprovados no Product Plan v0.2. O fluxo abaixo cobre o que falta até a banca. O escopo detalhado desta rodada vem do fundador e é registrado em `decisions.md` antes da fase 1.

| # | Fase | Dono | Colaboração | Entregável | Gate |
|---|---|---|---|---|---|
| 0 | Escopo da rodada | PM | Eng: esforço/risco · Designer: impacto nas telas | Escopo confirmado, o que entra e o que fica fora, riscos | 🔒 **Aprovar escopo** |
| 1 | Identidade visual | Designer | PM: aderência ao posicionamento (PHR, confiança, controle) | 2–3 direções para "Open Health" | 🔒 **Aprovar identidade visual** |
| 2 | Design system + telas | Designer | PM: regras e fluxos · Eng: viabilidade | Tokens, componentes, telas da jornada em alta fidelidade | 🔒 **Aprovar telas** |
| 3 | Arquitetura | Eng | Designer: tokens · PM: estados e regras | Estrutura de arquivos, modelo de dados, o que roda por roteiro | 🔒 Aprovar arquitetura (rápido) |
| 4 | Build | Eng | Designer: QA visual · PM: aceite por critério | Protótipo navegável no repo | — revisão interna |
| 5 | Publicação & apresentação | Eng + PM | Todos | GitHub Pages + README + roteiro da banca | 🔒 **Aprovar entrega final** |

## Regras de interação
1. Cada fase termina com um **handoff** curto: feito, decisões, pendências.
2. Antes de cada gate, o entregável passa por revisão cruzada dos outros dois agentes.
3. No gate você recebe resumo + entregável + opções e responde **Aprovar / Ajustar / Rejeitar**.
4. Decisões vão para `decisions.md`, com o ID do Product Plan quando houver.
5. Ajuste → o dono refaz e volta ao mesmo gate.
