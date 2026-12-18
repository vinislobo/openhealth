# Open Health

**Registro pessoal de saúde (PHR)** centrado no paciente: receita, exame e consulta num lugar só, e a pessoa decide quem vê o quê, por quanto tempo.

O caso apresentado é a **Marina**, 38 anos, que trata hipotireoidismo. Ela reúne receita, consultas e exames, chega preparada ao retorno, compartilha o histórico com a **Dra. Helena Prado** e decide quando revogar o acesso.

> O Open Health não é prontuário oficial, não faz diagnóstico, não recomenda conduta clínica e não substitui orientação profissional. Em emergência, ligue 192.

**Link:** https://vinislobo.github.io/openhealth/

---

## Como rodar localmente

Não há etapa de build. Use uma das opções abaixo:

- **Abrir o arquivo:** dê dois cliques em `index.html`.
- **Servidor local**, que é o mais parecido com o GitHub Pages:
  ```bash
  python3 -m http.server 8000
  # acesse http://localhost:8000
  ```

Você precisa de internet só para as fontes (Google Fonts). Sem internet, o protótipo funciona igual, com as fontes de reserva do sistema.

## Estrutura

| Caminho | O que é |
|---|---|
| `index.html` | Ponto de entrada da SPA |
| `assets/app.js` | Roteador por hash, estado compartilhado, telas e interações |
| `assets/app.css` | Tokens da identidade (D28 + tipografia D41), moldura de celular, barra de apresentação, foco e movimento |
| `assets/data.js` | Dados do caso: Marina, Theo e Dra. Helena |
| `design-source/` | As 15 telas aprovadas (D30–D35). São a referência visual e de texto e não fazem parte do site |
| `deliverables/` | Entregas de Produto, Design e Engenharia (`03-prototipo/arquitetura.md`) |
| `decisions.md` · `WORKFLOW.md` · `docs/` | Registro de decisões, fluxo do time e Product Plan |

## Mapa de rotas

| Rota | Tela | Nível |
|---|---|---|
| `#/` | 01 Landing | Funcional |
| `#/entrar` | 02 Cadastro / entrar | Funcional (sem autenticação) |
| `#/painel` | 03 Painel do paciente | Funcional |
| `#/consulta/nova` | 04 Nova consulta (4 modos) | Funcional |
| `#/consulta/revisar` | 05 Revisar dados extraídos | Funcional |
| `#/consulta` | 06 Detalhe da consulta | Funcional |
| `#/acompanhante` | 07 Acompanhante inteligente | Funcional (respostas de roteiro) |
| `#/historico` | 08 Histórico | Funcional |
| `#/exame` | 09 Detalhe do exame (TSH) | Funcional |
| `#/perfil` | 10 Perfil do paciente | Navegável |
| `#/crescimento` | 16 Curva de crescimento do Theo (dependente) | Funcional |
| `#/primeiros-passos` | 17 Primeiros passos (conta nova) | Funcional |
| `#/emergencia` | 15 Carteira de emergência + SOS | Funcional (SOS sem acionamento real) |
| `#/pro` | 11 Painel do profissional | Navegável |
| `#/pro/consulta` | 12 Consulta (profissional) | Funcional |
| `#/pro/perfil` | 13 Perfil do profissional | Navegável |
| `#/pro/financeiro` | 14 Painel financeiro | Navegável |

No computador, as telas do paciente aparecem dentro de uma moldura de celular. No celular, ocupam a tela toda. A landing e a área do profissional são páginas de largura total.

## Barra de apresentação

Fica fixa e discreta: acima do celular nas telas do paciente e no canto inferior direito nas demais. É recolhível pelo botão **Apresentação** (no celular ela já começa recolhida). Traz:

- atalhos para **Paciente**, **Profissional** e **Site**;
- o botão **Reiniciar**, com dois pontos de partida:
  - **Histórico preenchido:** Marina com tratamento, consultas e exames;
  - **Primeiro uso (vazio):** o painel mostra os primeiros passos e o estado vazio; a carteira começa para ser montada.

## Estado compartilhado (o que conecta a jornada)

O estado fica no `localStorage` do navegador, na chave `openhealth-estado`. Se o armazenamento estiver bloqueado, ele fica em memória. Nada sai do navegador. Se você abrir o paciente e o profissional em **duas abas**, as mudanças aparecem na outra aba com o aviso "Sincronizado".

1. **Revisão → detalhe:** a data corrigida (2026) ou mantida (2025) e os itens associados (parecer, pedido de exame, encaminhamento, medicação) aparecem no detalhe da consulta. O botão "Confirmar e salvar" só é liberado depois que você confere a data.
2. **Vínculo da médica:** pode ser feito no detalhe da consulta, pelo paciente, ou em `#/pro/consulta`, pela profissional, com o token `OH-7K2-94Q`. Depois do vínculo, os dois lados mostram a médica vinculada. Se a paciente revogar, a profissional passa a ver "Acesso revogado pela paciente" e deixa de ver os exames da Marina no painel.
3. **Anotação:** a médica salva a anotação em `#/pro/consulta`. Ela aparece no detalhe da consulta e no "Depois da consulta" do acompanhante.
4. **Perguntas:** as perguntas marcadas com "Levar para a consulta" no acompanhante, e a dúvida sobre a dose, aparecem em "Perguntas que a paciente trouxe", com a contagem.
5. **Carteira:** o que você liga ou desliga e a opção de ativar ou desativar ficam salvos, e o perfil mostra o resumo. O SOS percorre o fluxo completo (confirmação, alerta ativo, encerrar), sem acionar nada de verdade.
6. **Perfil exibido (dependente):** o seletor no topo do painel troca entre a Marina e o filho dela, **Theo** (2 anos). O painel do Theo mostra a puericultura mensal com a Dra. Paula Nogueira (pediatra), a próxima consulta, a caderneta de vacinas e a **curva de crescimento** (`#/crescimento`): peso e comprimento mês a mês sobre as curvas da OMS (P3 a P97), com percentil aproximado em cada ponto e os eventos de 10–11 meses (bronquiolite) e 15 meses (recuperação). Os meses 17 a 23 da curva de comprimento da OMS são interpolados entre 16 e 24 meses.
7. **Saúde mental privada por padrão:** as sessões de Psicologia da Marina (Dra. Renata Alves) aparecem no histórico com cadeado e selo "Privado". Elas nunca aparecem para a profissional nem na carteira. No compartilhamento (detalhe da consulta), a linha "Saúde mental · privado por padrão" começa desligada; se a Marina ligar e liberar o acesso, a Dra. Helena passa a ver as datas da psicologia (sem conteúdo). Revogar desliga de novo. No acompanhante, mensagens que indiquem crise mostram o CVV 188 e o 192 e não entram na lista da consulta.
8. **Cadastro e primeiros passos:** "Criar minha conta" (na landing ou em `#/entrar`) usa o nome digitado, começa uma conta vazia e abre `#/primeiros-passos` com 3 passos: montar a carteira de emergência, adicionar o primeiro documento e pré-agendar um check-up (nova consulta em modo manual). Cada passo concluído avança a barra (0/3 → 3/3) e, no fim, aparece a mensagem de tudo pronto. Enquanto faltar passo, o painel vazio mostra o card de primeiros passos. "Explorar com a conta da Marina" volta ao histórico preenchido.

## Roteiro sugerido para a apresentação (cerca de 5 minutos)

Antes de começar, clique em **Reiniciar → Histórico preenchido**.

**Paciente (cerca de 2,5 min)**
1. `#/painel`: o tratamento ativo aparece primeiro, com a evolução do TSH e o retorno de hoje às 16h.
2. Toque em "Separei 4 perguntas para hoje" para abrir o **acompanhante**. Marque "Levar para a consulta" na pergunta do TSH e toque em "Posso aumentar a dose por conta própria?". Mostre que a dúvida vira pergunta para a médica e que o aviso de limites e do 192 está na tela.
3. Toque no botão **+** para abrir a **nova consulta**. Com **Foto da receita** selecionada, toque em "Ler receita".
4. Na **revisão**, a data vem errada de propósito. Mostre que o botão de salvar está bloqueado. Toque em "Sim, corrigir" e depois em "Confirmar e salvar".
5. No **detalhe da consulta**, a data corrigida, o parecer, o pedido de exame e o encaminhamento já aparecem. Em "Sua médica no Open Health", mostre o QR e o token e toque em "Liberar acesso para a Dra. Helena".

**Profissional (cerca de 1,5 min)**
6. Clique em **Profissional** na barra de apresentação para ir ao painel com a agenda do dia. Marina aparece com "histórico compartilhado".
7. Abra a consulta das 16h para ver o TSH compartilhado. Leia as **perguntas que a paciente trouxe** e mostre que alergias e perfil aparecem como "Não compartilhado".
8. Edite a anotação e toque em **Salvar e sincronizar**. O aviso "Sincronizado" aparece.

**Paciente de novo (cerca de 1 min)**
9. Clique em **Paciente** e abra o retorno de hoje. A **anotação da médica** aparece sincronizada.
10. Toque em **Revogar acesso**. Se quiser, volte em Profissional → Consultas para mostrar "Acesso revogado pela paciente".
11. Abra **Emergência** e ligue ou desligue itens do cartão. Toque em **Pedir ajuda agora**, depois em "Sim, chamar", e mostre o alerta ativo. Termine em "Estou bem, encerrar alerta".

**Extras (cerca de 2 minutos, se houver tempo)**
12. No painel, troque o perfil para **Theo · 2 anos** e abra a **curva de crescimento**. Toque no ponto dos 10 meses (bronquiolite, perto do P15) e depois no dos 15 meses (recuperação). Mostre o aviso "quem avalia é o pediatra".
13. Em **Histórico**, mostre as sessões de psicologia com cadeado. No detalhe da consulta, mostre "Saúde mental · privado por padrão" desligado.
14. Na landing, preencha um nome em **Criar minha conta** para mostrar os **primeiros passos** de quem começa do zero.

Para mostrar só o primeiro uso, clique em **Reiniciar → Primeiro uso (vazio)**.

## Como funciona por dentro

É um site estático: não há servidor, banco de dados nem IA. As integrações seguem um roteiro local:

- **Login e cadastro:** não há autenticação. Os campos vêm preenchidos e nada é enviado.
- **Leitura de receita, gravação e transcrição:** sempre levam à mesma revisão, com a receita da Clínica Aurora. Nenhum arquivo é lido e nenhum áudio é captado.
- **Acompanhante inteligente:** as respostas seguem um roteiro, não há modelo de IA. Texto digitado livremente vira pergunta na lista do retorno.
- **QR code e token:** são fixos e decorativos. "Ler QR code" e "Liberar acesso para a Dra. Helena" fazem o vínculo direto.
- **Prazo de acesso** ("até 19/12, 23h59"): é só um texto, não expira de verdade.
- **SOS:** não liga para o SAMU 192 e não compartilha a localização. É uma hipótese de produto (D34).
- **Sincronização com Google Agenda e Outlook:** é só um botão que liga e desliga.
- **Documentos de origem e laudos:** "Ver", "Abrir laudo", "Editar" e "Adicionar local" mostram o aviso "Em breve".
- **Datas:** "hoje" é sempre quinta, 18/12/2026.

## Limitações conhecidas

- Os filtros do histórico (Todos, Tireoide, 2026) são ilustrativos.
- O seletor de perfil troca só o painel; histórico, perfil e carteira são sempre da Marina. A curva do Theo abre pelo link mesmo numa conta nova.
- As sessões de psicologia não abrem detalhe próprio.
- Na conta nova, o primeiro documento usa a mesma receita da Clínica Aurora.
- Há só um exame detalhado (TSH). Os demais links de exame abrem a mesma tela.
- Os itens antigos do histórico abrem o detalhe da consulta de hoje.
- O formulário manual de nova consulta não cria uma consulta nova no histórico.
- O estado é guardado por navegador. Para apresentar em outra máquina, use "Reiniciar".
- A acessibilidade foi revisada por código (rótulos, foco, `aria-pressed`, `prefers-reduced-motion`), mas ainda não passou por teste com leitor de tela.

## Publicação (GitHub Pages)

Configure **Settings → Pages → Deploy from a branch → `main` / root**. Todos os caminhos são relativos, então o site funciona em `https://<usuário>.github.io/openhealth/`.
