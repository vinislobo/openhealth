# Registro de decisões — Open Health

Decisões D01–D16 estão no Product Plan v0.2 (`docs/`). Novas decisões a partir daqui.

| ID | Data | Decisão | Fase | Aprovado por |
|---|---|---|---|---|
| D17 | 2026-12-18 | Time de três agentes (PM, Designer, Eng) com gates de aprovação do fundador, conforme `WORKFLOW.md` | Setup | Fundador |
| D18 | 2026-12-18 | Protótipo em HTML estático publicado via GitHub Pages, repositório `openhealth` (resolve parte de D08) | Setup | Fundador |
| D19 | 2026-12-18 | Escopo v1 (`deliverables/01-produto/escopo-v1.md`) substitui PRD/wireframe do Product Plan v0.2 | 0 | Fundador |
| D20 | 2026-12-18 | Jornada principal funcional; demais telas navegáveis | 0 | Fundador |
| D21 | 2026-12-18 | Painel financeiro enxuto | 0 | Fundador |
| D22 | 2026-12-18 | Médico vinculado lê e anota; nunca edita o histórico | 0 | Fundador |
| D23 | 2026-12-18 | IA (conselheiro, transcrição, receita) simulada com roteiro, sem envio externo | 0 | Fundador |
| D24 | 2026-12-18 | Login, agendas e notificações simulados | 0 | Fundador |
| D25 | 2026-12-18 | Carteira de emergência entra no escopo (tela 15, funcional) | 0 | Fundador |
| D26 | 2026-12-18 | 🔒 Gate 0 aprovado: escopo v1 (15 telas) | 0 | Fundador |
| D27 | 2026-12-18 | Diretriz de design: tipografia incomum em protótipos de IA (evitar Inter, Roboto, Poppins, Montserrat, Space Grotesk, DM Sans etc.), identidade original | 1 | Fundador |
| D28 | 2026-12-18 | 🔒 Gate 1 aprovado: identidade visual Direção D "Fio + Caderno" — logo e paleta da A (petróleo #0E4D5A, coral #F26A4B, neutros), tipografia e elementos da B (Gloock títulos/números, Schibsted Grotesk UI, Spline Sans Mono dados, fita do tratamento atual), estética editorial (linhas finas, seções numeradas, coral só como assinatura). Familjen Grotesk só no logo | 1 | Fundador |
| D29 | 2026-12-18 | Fase 2: telas desenhadas na prancha "Open Health — Telas" em lotes com gate por lote; se o prazo apertar, telas restantes vão direto para o HTML | 2 | Fundador |
| D30 | 2026-12-18 | 🔒 Lote 1 aprovado: landing, cadastro/entrar, painel do paciente (com ajuste do fundador no passo 4: "Compartilhe com seu médico") | 2 | Fundador |
| D31 | 2026-12-18 | 🔒 Lote 2 aprovado: nova consulta, revisar extração, detalhe da consulta (com parecer médico adicionado pelo fundador) | 2 | Fundador |
| D32 | 2026-12-18 | 🔒 Lote 3 aprovado: acompanhante inteligente, histórico, detalhe do exame | 2 | Fundador |
| D33 | 2026-12-18 | 🔒 Lote 4 aprovado: perfil (com telefone, adicionado pelo fundador) e carteira de emergência | 2 | Fundador |
| D34 | 2026-12-18 | Botão SOS na carteira (fundador): compartilha localização com o contato e aciona ambulância — **simulado**; apresentar como hipótese de produto. Riscos: não há integração pública com o SAMU 192; localização em tempo real exige consentimento e base legal (LGPD); acionamento acidental mitigado com confirmação | 2 | Fundador |
| D35 | 2026-12-18 | 🔒 Lote 5 aprovado: área do profissional (painel, consulta, perfil, financeiro). Fase 2 (telas) concluída: 15 telas na prancha "Open Health — Telas" | 2 | Fundador |
| D36 | 2026-12-18 | 🔒 Arquitetura aprovada (`deliverables/03-prototipo/arquitetura.md`): SPA estática, rotas por hash, estado compartilhado em localStorage, moldura de celular no desktop, GitHub Pages | 3 | Fundador |
| D37 | 2026-12-18 | v1 mantém cadastro e vínculo simulados (só Marina). **Próxima versão (backlog):** cadastro local no navegador (conta nova começa vazia) + aba Pacientes do profissional com "+ Incluir paciente" (token ou manual), sem backend | 3 | Fundador |
| D38 | 2026-12-18 | Build v1 concluído (184 verificações automáticas, 0 falhas); revisão visual e aceite funcional internos OK; publicado no GitHub Pages | 4–5 | PM / Designer |
| D39 | 2026-12-18 | Mapa de funcionalidades (banner 1920×1080) e PRD final v1 criados para a banca | 5 | PM / Designer |
| D40 | 2026-12-18 | Revisão R1 após teste do fundador (a executar em lote): nova tipografia sem serifa (3 opções: Hanken Grotesk / Funnel / Host Grotesk), logo maior e proporcional, remover selos de demo e menções a protótipo acadêmico, corrigir landing no mobile, link do painel para a home. Avisos de saúde permanecem | R1 | Fundador / PM |
| D41 | 2026-12-18 | 🔒 Tipografia v2 aprovada: opção 2, Funnel Display (títulos e números) + Funnel Sans (interface); substitui Gloock/Schibsted/Spline na execução da R1 | R1 | Fundador |
| D42 | 2026-12-18 | 6 proto-personas criadas (Seu Antônio 74, Theo 2 com curva OMS, Camila 27 novo usuário, Rafael 30 fisio+acupuntura, Júlia 20 psicóloga, Larissa 30 saúde feminina). Funcionalidades novas sugeridas ficam como hipótese até aprovação de escopo | Personas | Fundador / PM |
| D43 | 2026-12-18 | Escopo R1 ampliado com as personas: perfil de dependente + curva de crescimento OMS (R1.7), saúde mental privada por padrão (R1.8), primeiros passos para quem não tem histórico (R1.9); nenhuma menção a dados fictícios em nenhum artefato (R1.10). Execução aguarda checagem dos requisitos da banca | R1 | Fundador |
| D44 | 2026-12-18 | 🔒 R1 executada (R1.1–R1.10): tipografia Funnel, logo novo, sem selos de demo/fictício/acadêmico, landing mobile corrigida, link painel→site, Theo (filho da Marina) com curva OMS, saúde mental privada por padrão, primeiros passos. Nomes "Exemplo" trocados por "Duarte". 311 verificações automáticas, 0 falhas | R1 | PM / Eng |
| D45 | 2026-12-18 | Sem teste com usuários antes da banca (decisão do fundador). Critério "Validação e testes" apoiado na pesquisa de ago/2026 (validação do problema) e na avaliação interna do fundador (R1); declarar isso com transparência | Banca | Fundador |
