# Open Health — Arquitetura do protótipo (proposta do Engenheiro)

**Status:** aguardando gate 🔒 do fundador · **Base:** telas aprovadas D30–D35, identidade D28

## Decisões propostas
1. **Site estático, sem build:** `index.html` + `assets/app.css` + `assets/app.js` + `assets/data.js`. Abre direto do GitHub Pages ou com duplo clique no arquivo.
2. **SPA com rotas por hash** (`#/painel`, `#/consulta/nova`, `#/pro/consulta`…): um link por tela, que a banca pode abrir direto e o botão voltar do navegador funciona.
3. **Estado compartilhado entre telas** (`localStorage`, chave `openhealth-demo`): a jornada fica conectada — a data corrigida na revisão aparece no detalhe, o vínculo da médica aparece nas duas áreas, a anotação salva pela médica aparece para a paciente, a carteira lembra o que está ligado.
4. **Botão "Reiniciar demo"** sempre visível, com dois pontos de partida: histórico preenchido (Marina) e primeiro uso (vazio) — D14.
5. **Visual:** tokens da identidade D28 em CSS variables; fontes via Google Fonts; paciente em moldura de celular no desktop (tela cheia no celular); profissional em layout desktop responsivo.
6. **Simulações explícitas:** leitura de receita, transcrição, gravação, acompanhante (roteiro), QR/token, SOS e sincronização de agenda. Nenhuma chamada externa com dado de saúde.
7. **Acessibilidade:** botões e links reais, labels, foco visível, contraste AA, `prefers-reduced-motion`.
8. **Publicação:** GitHub Pages a partir da branch `main`, raiz. README com link, como rodar e o que é simulado.

## Mapa de rotas
| Rota | Tela |
|---|---|
| `#/` | 01 Landing |
| `#/entrar` | 02 Cadastro / entrar |
| `#/painel` | 03 Painel do paciente |
| `#/consulta/nova` | 04 Nova consulta |
| `#/consulta/revisar` | 05 Revisar dados extraídos |
| `#/consulta` | 06 Detalhe da consulta |
| `#/acompanhante` | 07 Acompanhante inteligente |
| `#/historico` | 08 Histórico |
| `#/exame` | 09 Detalhe do exame |
| `#/perfil` | 10 Perfil do paciente |
| `#/emergencia` | 15 Carteira de emergência + SOS |
| `#/pro` | 11 Painel do profissional |
| `#/pro/consulta` | 12 Consulta (profissional) |
| `#/pro/perfil` | 13 Perfil do profissional |
| `#/pro/financeiro` | 14 Painel financeiro |
