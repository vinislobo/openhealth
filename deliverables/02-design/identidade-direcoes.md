# Open Health — Identidade visual: 3 direções

**Fase:** 1 · **Dono:** Designer · **Revisão:** PM (posicionamento), Eng (fontes/viabilidade) · **Status:** aguardando gate 🔒 do fundador
**Data:** 18/12/2026 · **Base:** escopo v1 (D19–D26), diretriz tipográfica D27

## Premissas que valem para as 3 direções

- **Eixo do conceito:** histórico disperso → reunido → útil na consulta, com o paciente no controle do que compartilha. Toda direção traduz isso em símbolo, cor e tom.
- **Referência de atitude (não de forma):** a clareza, o tom direto e a confiança de Nubank e Wise. Nenhuma direção usa roxo, verde-floresta, verde-limão, fontes ou elementos de marca deles.
- **Saúde sem clichê:** nada de cruz (a cruz vermelha é emblema protegido e a verde remete a farmácia), estetoscópio, coração com batimento ou azul-hospital genérico.
- **Fontes:** todas fora da lista proibida da D27 e publicadas no Fontsource. Conferi os pacotes no registro npm (v5.3.x), que é o que o jsDelivr serve. Formato de carga: `https://cdn.jsdelivr.net/npm/@fontsource/<slug>@5/<peso>.css`. Todas cobrem o subset latin (acentos do português).
- **Contraste:** razões WCAG 2.x calculadas em Python (luminância relativa). Meta: texto normal ≥ 4,5:1; texto grande e componentes de UI ≥ 3:1. Borda decorativa de card não precisa de 3:1, mas borda de input precisa. Por isso cada paleta tem uma "borda forte".
- **Selo "Demo · dados fictícios"** usa a cor `info` de cada direção.

---

## Direção A — "Fio"

**Conceito:** a saúde do paciente está espalhada em pontos soltos (receita aqui, exame ali, consulta lá), e o Open Health é o fio que os une num desenho só, um "O" que o próprio paciente fecha. É calmo e confiável como um banco digital bem feito, com um toque quente que impede que fique frio.

### Tipografia

| Papel | Fonte | Slug Fontsource | Pesos |
|---|---|---|---|
| Display (títulos, números grandes, wordmark) | Familjen Grotesk | `familjen-grotesk` | 600, 700 |
| Texto (UI, corpo, formulários) | Onest | `onest` | 400, 500, 600 |
| Mono (valores de exame, datas, token) | Martian Mono | `martian-mono` | 400, 500 |

**Por que foge do óbvio:** Familjen Grotesk é um grotesco escandinavo com traços de tinta e terminais ligeiramente irregulares. Parece humano sem virar "fonte fofa". Onest é um sans de UI bem desenhado e pouquíssimo usado fora do Leste Europeu, com altura-x generosa, que funciona bem em 14–16 px no celular. Martian Mono é largo e técnico e deixa os resultados de exame (ex.: `TSH 2,8 mUI/L`) com cara de dado confiável, sem o visual de terminal do JetBrains Mono.

### Paleta

| Token | HEX | Uso |
|---|---|---|
| Primária — Petróleo | `#0E4D5A` | Botões principais, links, cabeçalho, gráfico |
| Acento — Coral | `#F26A4B` | Destaque do símbolo, ponto "novo", badge do Conselheiro. **Só como preenchimento com texto escuro.** |
| Fundo | `#F6F7F4` | Fundo de app |
| Superfície | `#FFFFFF` | Cards, sheets |
| Texto | `#13232A` | Texto principal |
| Texto secundário | `#52636B` | Legendas, metadados |
| Borda | `#D7DFDE` | Divisórias e cards (decorativa) |
| Borda forte | `#7D8E92` | Inputs, controles |
| Sucesso | `#1E7A4C` | |
| Alerta | `#8F5C00` | Texto de alerta; fundo do alerta em tom claro derivado |
| Erro | `#BE3329` | |
| Info | `#2A5FA8` | Selo demo, dicas |

**Contraste (calculado):**

| Par | Razão | Resultado |
|---|---|---|
| Texto / fundo | 15,00:1 | AA |
| Texto secundário / fundo | 5,82:1 | AA |
| Texto / superfície | 16,13:1 | AA |
| Texto secundário / superfície | 6,26:1 | AA |
| Branco / primária (botão) | 9,43:1 | AA (AAA) |
| Primária como texto/link sobre fundo | 8,77:1 | AA |
| Texto escuro / acento coral | 5,33:1 | AA |
| Branco / acento coral | 3,03:1 | Só texto grande. **Não usar** branco em texto pequeno sobre coral |
| Sucesso / Alerta / Erro / Info sobre superfície | 5,33 / 5,68 / 5,68 / 6,36 | AA |
| Branco sobre Sucesso / Erro / Info | 5,33 / 5,68 / 6,36 | AA |
| Borda forte / superfície | 3,41:1 | AA para componente de UI |

### Assinatura

- **Wordmark:** `open health` em caixa-baixa, Familjen Grotesk, com contraste de peso: "open" em 700 e "health" em 600, tracking −0,02em, tudo na cor Texto (ou branco sobre Petróleo). A caixa-baixa tira a formalidade de "instituição de saúde" sem perder sobriedade. O símbolo fica à esquerda, com altura igual à altura das ascendentes.
- **Símbolo "O que se fecha":** um anel aberto com um ponto coral no vão. O histórico disperso é o ponto que falta, e quando ele entra o círculo se completa.
  ```svg
  <svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
    <!-- anel de 300°, aberto no quadrante superior direito -->
    <path d="M40 24 A16 16 0 1 1 32 10.14" fill="none" stroke="#0E4D5A" stroke-width="6" stroke-linecap="round"/>
    <!-- o ponto que completa o fio (a -30° do centro) -->
    <circle cx="37.86" cy="16" r="4" fill="#F26A4B"/>
  </svg>
  ```
  Funciona em 16 px (favicon) porque só tem duas formas. Dá para animar na landing e no carregamento: o ponto "viaja" pelo anel e encaixa no vão.

### Tom de voz

Parceiro calmo. Frases curtas, segunda pessoa ("você"), sem jargão e sem exclamação em excesso. Fala de saúde com seriedade e de interface com leveza.

- **Botão de nova consulta:** "+ Nova consulta"
- **Estado vazio do histórico:** "Nada por aqui ainda. Comece pela última consulta: uma foto da receita já resolve."
- **Aviso do Conselheiro:** "Separei 4 perguntas para o seu retorno. Não substituo a sua médica, só ajudo você a lembrar do que perguntar."
- **Headline de landing:** "Sua saúde, num fio só."

### Forma

- **Raio:** 12 px em cards, 8 px em inputs, pílula (999 px) em botões e chips. Equilibra o amigável e o sério.
- **Ícones:** traço de 1,75 px, cantos e terminais arredondados, grid de 24 px. Base Lucide (licença ISC), sem preenchimento, com exceção do estado ativo da tab bar.
- **Ilustração/infográfico:** nada de personagens. Ilustração vem do próprio símbolo: pontos e fios que se conectam (o infográfico "como funciona" mostra receita, exame e consulta como pontos que viram uma linha do tempo). Gráficos em linha de 2 px Petróleo, com a faixa de referência em Petróleo a 8% e o ponto mais recente em coral.

### Riscos e trade-offs

- Petróleo é seguro para saúde, mas fica perto do "teal de healthtech". A diferenciação depende do coral e da tipografia. Se o coral for usado com timidez, a marca vira genérica.
- Coral e erro (`#BE3329`) são da mesma família de cor. Regra: coral nunca aparece em mensagem de problema; erro sempre vem com ícone e texto.
- É a direção menos "ousada". Agrada à banca, mas impressiona menos à primeira vista.

---

## Direção B — "Caderno"

**Conceito:** o Open Health como o caderno de saúde que o paciente sempre quis ter e nunca conseguiu manter: escrito com cuidado, em papel bom, com uma fita marcando a página do tratamento atual. Editorial e acolhedor, transmite que aquela história é da pessoa e não do sistema.

### Tipografia

| Papel | Fonte | Slug Fontsource | Pesos |
|---|---|---|---|
| Display (títulos, wordmark, números de destaque) | Gloock | `gloock` | 400 (peso único) |
| Texto (UI, corpo) | Schibsted Grotesk | `schibsted-grotesk` | 400, 500, 700 |
| Mono (exames, datas, token) | Spline Sans Mono | `spline-sans-mono` | 400, 500 |

**Por que foge do óbvio:** Gloock é uma serifa de alto contraste com cortes afiados e ar de revista, longe das serifas "de IA" (Fraunces, Playfair, Instrument Serif). Schibsted Grotesk foi desenhada para um grupo de mídia nórdico: é sóbria, jornalística e muito legível em UI. Spline Sans Mono tem desenho suave, que conversa com a serifa sem parecer código.

### Paleta

| Token | HEX | Uso |
|---|---|---|
| Primária — Anil | `#283282` | Botões, links, cabeçalhos |
| Acento — Açafrão | `#E3A13A` | Fita marcadora, destaque do tratamento ativo, chip do Conselheiro. **Só preenchimento, com texto escuro.** |
| Fundo — Papel | `#FAF6EE` | Fundo de app |
| Superfície | `#FFFDF8` | Cards ("folhas") |
| Texto | `#1E1B2E` | |
| Texto secundário | `#5C566B` | |
| Borda | `#E4DCCB` | Divisórias e cards (decorativa) |
| Borda forte | `#8C8472` | Inputs, controles |
| Sucesso | `#2F6B3A` | |
| Alerta | `#8A5800` | |
| Erro | `#B3261E` | |
| Info | `#1E6A86` | Selo demo |

**Contraste (calculado):**

| Par | Razão | Resultado |
|---|---|---|
| Texto / fundo | 15,57:1 | AA |
| Texto secundário / fundo | 6,50:1 | AA |
| Texto / superfície | 16,51:1 | AA |
| Texto secundário / superfície | 6,89:1 | AA |
| Branco / primária (botão) | 11,24:1 | AA (AAA) |
| Primária como texto/link sobre fundo | 10,42:1 | AA |
| Texto escuro / acento açafrão | 7,53:1 | AA |
| Branco / açafrão | 2,23:1 | **Falha.** Açafrão nunca leva texto branco nem é usado como cor de texto |
| Sucesso / Alerta / Erro / Info sobre superfície | 6,29 / 5,94 / 6,43 / 5,97 | AA |
| Branco sobre Sucesso / Erro / Info | 6,39 / 6,54 / 6,07 | AA |
| Borda forte / superfície | 3,65:1 | AA para componente de UI |

### Assinatura

- **Wordmark:** `Open Health` em Gloock 400, com iniciais maiúsculas e tracking −0,01em, em Anil. Na versão vertical, "Open" fica sobre "Health", alinhados à esquerda, com entrelinha 0,95. A serifa dá ao nome um peso de "publicação de confiança".
- **Símbolo "Caderno com fita":** um bloco Anil de cantos suaves, um "o" vazado (o paciente, o *Open*) e uma fita açafrão pendurada na borda superior, que marca a página atual.
  ```svg
  <svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
    <rect x="4" y="4" width="40" height="40" rx="10" fill="#283282"/>
    <circle cx="20" cy="28" r="8" fill="none" stroke="#FAF6EE" stroke-width="4"/>
    <!-- fita marcadora com corte em V -->
    <path d="M31 4 H39 V22 L35 18.5 L31 22 Z" fill="#E3A13A"/>
  </svg>
  ```
  A fita vira elemento de interface: marca o tratamento ativo no painel e a consulta "atual" na linha do tempo.

### Tom de voz

Acolhedor e cuidadoso, como um bom médico de família que fala simples. Frases um pouco mais longas, convidativas, sem gírias. Jovem pela clareza, não pelo vocabulário.

- **Botão de nova consulta:** "Registrar consulta"
- **Estado vazio do histórico:** "Seu caderno ainda está em branco. Que tal começar pela consulta mais recente?"
- **Aviso do Conselheiro:** "Uma boa pergunta para o retorno: 'Meu TSH caiu, mas ainda me sinto cansada. Faz sentido rever a dose?' Quem decide sobre a dose é a sua médica. Eu só ajudo você a chegar com a dúvida pronta."
- **Headline de landing:** "Toda a sua história de saúde, num caderno que é só seu."

### Forma

- **Raio:** 6 px em cards e inputs, 10 px em botões. Mais reto, como papel.
- **Ícones:** traço fino de 1,5 px e terminais retos. Base Phosphor "Light" (MIT), para combinar com o contraste da serifa.
- **Ilustração/infográfico:** composições de "folhas" sobrepostas (cards levemente rotacionados ±2°) e marcações à mão (sublinhado, círculo) em açafrão. Gráficos finos em Anil, com rótulos em Gloock para o número principal.

### Riscos e trade-offs

- Serifa display em app de saúde pode parecer "revista" e pouco "startup". O tom jovem fica todo por conta do texto e do microcopy.
- Gloock tem um peso só, então a hierarquia depende de tamanho e da sans. E ela não funciona abaixo de ~20 px: proibido usar em labels.
- Fundo creme dá calor, mas um contraste visual (não WCAG) menor que o branco em telas de baixa qualidade. Também deixa a área do profissional (desktop, densa em dados) menos "ferramenta".
- Anil fica relativamente perto de azuis institucionais (banco, governo). A fita açafrão é o que diferencia.

---

## Direção C — "Sinal"

**Conceito:** saúde dita com clareza total: alto contraste, tipografia larga, informação que salta aos olhos. O controle é o tema: o símbolo nasce do marcador de canto de um QR code, que é como o paciente abre o acesso ao médico, e um dos cantos fica aberto. É a direção mais "startup", com atitude de produto que não pede desculpa.

### Tipografia

| Papel | Fonte | Slug Fontsource | Pesos |
|---|---|---|---|
| Display (títulos, wordmark) | Anybody | `anybody` (ou `@fontsource-variable/anybody` para o eixo de largura `wdth`) | 700, 800 |
| Texto (UI, corpo) | Atkinson Hyperlegible Next | `atkinson-hyperlegible-next` | 400, 500, 700 |
| Mono (exames, datas, token) | Atkinson Hyperlegible Mono | `atkinson-hyperlegible-mono` | 400, 500 |

**Por que foge do óbvio:** Anybody é um grotesco variável com eixo de largura que vai do condensado ao muito expandido. Expandido, dá uma voz de marca forte e única. Atkinson Hyperlegible foi desenvolvida pelo Braille Institute para leitores com baixa visão e diferencia I/l/1 e O/0. Num produto em que errar a leitura de "1,0" e "l,0" num exame importa, a fonte já é parte do argumento de acessibilidade para a banca. Raramente aparece em protótipos.

### Paleta

| Token | HEX | Uso |
|---|---|---|
| Primária — Cobre | `#B4440E` | Botões, destaques, símbolo |
| Acento — Cobalto | `#1D5BD6` | Links, gráficos, estado selecionado, Conselheiro |
| Fundo | `#F4F4EF` | |
| Superfície | `#FFFFFF` | |
| Texto | `#121212` | |
| Texto secundário | `#4B4B45` | |
| Borda | `#D4D4CB` | Decorativa |
| Borda forte | `#86867C` | Inputs, controles |
| Sucesso | `#16703D` | |
| Alerta | `#765700` | |
| Erro | `#BF1238` | |
| Info | `#0F6585` | Selo demo |

**Contraste (calculado):**

| Par | Razão | Resultado |
|---|---|---|
| Texto / fundo | 16,98:1 | AA |
| Texto secundário / fundo | 7,96:1 | AA |
| Texto / superfície | 18,73:1 | AA |
| Texto secundário / superfície | 8,78:1 | AA |
| Branco / primária (botão) | 5,56:1 | AA |
| Primária como texto sobre fundo | 5,04:1 | AA |
| Branco / acento cobalto | 5,97:1 | AA |
| Cobalto como texto/link sobre superfície | 5,97:1 | AA |
| Preto / cobalto | 3,14:1 | Só texto grande. Sobre cobalto, usar branco |
| Sucesso / Alerta / Erro / Info sobre superfície | 6,14 / 6,70 / 6,25 / 6,52 | AA |
| Branco sobre Sucesso / Erro / Info | 6,14 / 6,25 / 6,52 | AA |
| Borda forte / superfície | 3,67:1 | AA para componente de UI |

### Assinatura

- **Wordmark:** `OPEN HEALTH` em caixa-alta, Anybody 800 com `wdth` 125 (expandido) e tracking +0,02em. "OPEN" em Cobre e "HEALTH" em Texto. Em espaços pequenos, vira só o símbolo. A largura da fonte é a assinatura, porque ninguém mais na saúde usa letra larga.
- **Símbolo "Canto aberto":** o marcador de canto de um QR code (anel quadrado com miolo cheio), com o anel aberto no canto superior direito. É acesso sob controle: o paciente abre quando quer.
  ```svg
  <svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg">
    <!-- anel quadrado com abertura no canto superior direito -->
    <path d="M30 6 H6 V42 H42 V18" fill="none" stroke="#121212" stroke-width="6" stroke-linejoin="miter" stroke-linecap="square"/>
    <!-- miolo -->
    <rect x="16" y="16" width="16" height="16" rx="2" fill="#B4440E"/>
  </svg>
  ```
  Conversa direto com a tela de vincular médico (QR/token) e com a carteira de emergência (QR de acesso rápido): o símbolo "vira" funcionalidade.

### Tom de voz

Curto, direto e com uma pitada de atitude. Frases de no máximo uma linha, verbos no imperativo amigável e números em evidência. Firme nos limites clínicos.

- **Botão de nova consulta:** "Adicionar consulta"
- **Estado vazio do histórico:** "Zero consultas por aqui. Tira uma foto da receita que a gente preenche pra você."
- **Aviso do Conselheiro:** "Boa dúvida. Essa é com a sua médica: já anotei pra você levar no retorno."
- **Headline de landing:** "Seu histórico. Suas regras."

### Forma

- **Raio:** 4 px em tudo (cards, inputs, botões). Geométrico e decidido. Chips com 4 px também.
- **Ícones:** traço de 2 px, terminais e cantos retos (*square*), grid de 24 px. Base Tabler Icons (MIT), ajustada para *square caps*.
- **Ilustração/infográfico:** blocos de cor chapada (Cobre, Cobalto, preto) e números enormes em Anybody expandido ("4 exames. 1 linha do tempo."). Sem ilustração figurativa. Gráficos com linha de 2,5 px Cobalto e ponto atual em Cobre.

### Riscos e trade-offs

- Laranja-cobre como primária é incomum em saúde (bom para a diferenciação), mas fica próximo de alerta e erro. Exige disciplina: alerta e erro sempre com ícone e texto, e a primária nunca é usada para status.
- O tom e a letra larga podem soar "barulhentos" para um público que lida com doença crônica. O risco é parecer app de fintech/esporte, e não de cuidado.
- Anybody expandido ocupa muita largura: no mobile, títulos longos ("Carteira de emergência") quebram feio. Vai precisar de `wdth` menor em títulos de tela.
- Dois pesos de cor fortes (Cobre e Cobalto) competem se não houver uma regra clara de uso.

---

## Comparativo rápido

| | A — Fio | B — Caderno | C — Sinal |
|---|---|---|---|
| Sensação | Calmo, confiável, moderno | Acolhedor, editorial, pessoal | Ousado, claro, "startup" |
| Display / Texto | Familjen Grotesk / Onest | Gloock / Schibsted Grotesk | Anybody / Atkinson Hyperlegible Next |
| Primária / Acento | Petróleo `#0E4D5A` / Coral `#F26A4B` | Anil `#283282` / Açafrão `#E3A13A` | Cobre `#B4440E` / Cobalto `#1D5BD6` |
| Símbolo | Anel aberto + ponto que fecha | Caderno com fita | Canto de QR aberto |
| Força | Narrativa "disperso → reunido" literal | Posse e cuidado com a própria história | Controle e acessibilidade |
| Maior risco | Pode parecer genérico | Pouco "startup"; serifa limita UI | Agressivo para saúde; laranja × alerta |
| Área do profissional (desktop) | Muito boa | Média | Boa |

## Recomendação

Recomendo a **A — Fio**: o símbolo conta sozinho a tese da pesquisa (histórico disperso → reunido, no controle do paciente), e a paleta Petróleo + Coral passa confiança sem ficar fria.
É a que melhor atende as duas pontas do produto (paciente no celular e profissional no desktop), com contraste folgado (9,43:1 no botão) e o menor risco de soar errado para quem lida com doença.
Se o fundador quiser mais acessibilidade como argumento para a banca, dá para trocar só o texto da A por Atkinson Hyperlegible Next (da C) sem perder a identidade.
