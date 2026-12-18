/* ==========================================================================
   Open Health — protótipo navegável (SPA estática, sem build)
   - Rotas por hash (#/painel, #/pro/consulta…), uma por tela aprovada.
   - Estado compartilhado em localStorage (chave "openhealth-demo"), com
     fallback em memória quando o navegador bloqueia o armazenamento.
   - Tudo é simulado: leitura de receita, gravação, acompanhante, QR/token,
     SOS e sincronização de agenda. Nenhuma chamada de rede além das fontes.
   ========================================================================== */
(function () {
  'use strict';

  var D = window.OH_DATA;
  var CHAVE = 'openhealth-demo';
  var VERSAO = 1;

  /* ------------------------------------------------------------------------
     Utilitários
     ------------------------------------------------------------------------ */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function se(cond, a, b) { return cond ? a : (b || ''); }
  function cada(lista, fn) { return lista.map(fn).join(''); }
  var reduzMovimento = false;
  try { reduzMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { /* sem suporte */ }

  /* ------------------------------------------------------------------------
     Estado compartilhado (persistido)
     ------------------------------------------------------------------------ */
  function estadoInicial(seed) {
    return {
      v: VERSAO,
      seed: seed === 'vazio' ? 'vazio' : 'cheio',      // "Histórico preenchido" ou "Primeiro uso"
      revisao: {                                       // Revisar → Detalhe da consulta
        data: null,                                    // null | 'fix' (2026) | 'keep' (2025)
        sel: { par: true, ex: true, enc: true, med: true },
        salva: false
      },
      vinculo: 'nenhum',                               // 'nenhum' | 'ativo' | 'revogado'
      anotacao: { texto: D.anotacaoPadrao, salva: false, hora: null },
      perguntas: { 0: true },                          // perguntas marcadas no acompanhante
      duvidaDose: false,                               // pergunta criada a partir da dúvida
      semResposta: false,                              // "Deixar na lista" (depois da consulta)
      carteira: { ativa: true, on: { al: true, med: true, cond: true, sang: true, cont: true, end: false } },
      agenda: { g: false, o: false }
    };
  }

  // Armazenamento com try/catch e fallback em memória
  var memoria = {};
  var armazem = {
    ler: function () {
      try { return window.localStorage.getItem(CHAVE); } catch (e) { return memoria[CHAVE] || null; }
    },
    gravar: function (v) {
      memoria[CHAVE] = v;
      try { window.localStorage.setItem(CHAVE, v); } catch (e) { /* fica só em memória */ }
    }
  };

  function mesclar(base, extra) {
    if (!extra || typeof extra !== 'object') return base;
    Object.keys(base).forEach(function (k) {
      if (!(k in extra)) return;
      var b = base[k], x = extra[k];
      if (b && typeof b === 'object' && !Array.isArray(b) && x && typeof x === 'object') base[k] = mesclar(b, x);
      else if (x !== undefined) base[k] = x;
    });
    // chaves dinâmicas (ex.: perguntas marcadas)
    Object.keys(extra).forEach(function (k) { if (!(k in base)) base[k] = extra[k]; });
    return base;
  }

  function carregar() {
    try {
      var bruto = armazem.ler();
      if (bruto) {
        var salvo = JSON.parse(bruto);
        if (salvo && salvo.v === VERSAO) {
          var base = estadoInicial(salvo.seed);
          base.perguntas = {};
          return mesclar(base, salvo);
        }
      }
    } catch (e) { /* estado corrompido: recomeça */ }
    return estadoInicial('cheio');
  }

  var S = carregar();
  function persistir() { armazem.gravar(JSON.stringify(S)); }

  /** Altera o estado, salva e redesenha a tela atual */
  function mudar(fn) { fn(S); persistir(); render(false); }

  /* Estado de interface (não persistido): abas, modos, rascunhos */
  var UI = {};
  function ui(rota, padrao) {
    if (!UI[rota]) UI[rota] = padrao ? JSON.parse(JSON.stringify(padrao)) : {};
    return UI[rota];
  }
  function mudarUI(rota, fn) { fn(ui(rota)); render(false); }

  /* ------------------------------------------------------------------------
     Toast
     ------------------------------------------------------------------------ */
  var toastEl, toastTimer;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.classList.remove('on');
    toastEl.textContent = msg;
    // força reflow para reiniciar a transição
    void toastEl.offsetWidth;
    toastEl.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('on'); }, 2200);
  }

  /* ------------------------------------------------------------------------
     Peças visuais reutilizadas (copiadas das telas aprovadas)
     ------------------------------------------------------------------------ */
  function logoSimbolo(tam, traco) {
    return '<svg width="' + tam + '" height="' + tam + '" viewBox="0 0 48 48" aria-hidden="true"><path d="M40 24 A16 16 0 1 1 32 10.14" fill="none" stroke="' + traco + '" stroke-width="5" stroke-linecap="round"></path><circle cx="37.86" cy="16" r="4" fill="#F26A4B"></circle></svg>';
  }
  function wordmark(tam) {
    return '<span style="font-family: \'Familjen Grotesk\', sans-serif; font-size: ' + tam + 'px; letter-spacing: -0.02em"><b style="font-weight: 700">open</b> <span style="font-weight: 600">health</span></span>';
  }
  function selo(txt, claro) { return '<span class="selo' + (claro ? ' selo-claro' : '') + '">' + txt + '</span>'; }

  var ICO = {
    voltar: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"></path></svg>',
    sino: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#13232A" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"></path><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"></path></svg>',
    chat: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#13232A" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>',
    chatGrande: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#13232A" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path><path d="M8 9h8M8 13h5"></path></svg>',
    inicio: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V21H3z"></path></svg>',
    relogio: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 7v5l3 2"></path><circle cx="12" cy="12" r="9"></circle></svg>',
    cartao: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="13" rx="2"></rect><path d="M12 10v5M9.5 12.5h5"></path></svg>',
    pessoa: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"></circle><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"></path></svg>',
    camera: function (tam, borda) { return '<svg width="' + tam + '" height="' + tam + '" viewBox="0 0 24 24" fill="none" stroke="#13232A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"></path><circle cx="12" cy="13" r="3.5"></circle></svg>'; },
    alerta: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 9v4M12 17h.01"></path><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"></path></svg>',
    upload: '<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#0E4D5A" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"></path><path d="M14 3v6h6M12 18v-6M9 15l3-3 3 3"></path></svg>',
    enviar: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"></path></svg>',
    proInicio: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V21H3z"></path></svg>',
    proDoc: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9zM14 3v6h6"></path></svg>',
    proBarras: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"></path></svg>',
    proPessoa: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"></path></svg>'
  };

  /** Botão de voltar + selo de demo, topo padrão das telas internas do paciente */
  function topoVoltar(href, seloTxt) {
    return '<div style="padding: 18px 16px 0; display: flex; justify-content: space-between; align-items: center">' +
      '<a href="' + href + '" aria-label="Voltar" class="icon-btn">' + ICO.voltar + '</a>' +
      selo(seloTxt) + '</div>';
  }

  /** Grupo de botões tipo pílula (abas). itens: [{rotulo, act, arg, on}] */
  function pilulas(itens, estiloExtra) {
    return '<div class="seg"' + (estiloExtra ? ' style="' + estiloExtra + '"' : '') + '>' + cada(itens, function (i) {
      return '<button type="button" data-act="' + i.act + '" data-arg="' + (i.arg || '') + '" aria-pressed="' + (i.on ? 'true' : 'false') + '"' + (i.pad ? ' style="padding: ' + i.pad + '"' : '') + '>' + i.rotulo + '</button>';
    }) + '</div>';
  }

  /** Barra inferior do app do paciente */
  function tabbar(ativo) {
    function item(rota, rotulo, icone) {
      return '<a href="#' + rota + '"' + (ativo === rota ? ' aria-current="page"' : '') + '>' + icone + rotulo + '</a>';
    }
    return '<nav class="tabbar" aria-label="Navegação do app">' +
      item('/painel', 'Início', ICO.inicio) +
      item('/historico', 'Histórico', ICO.relogio) +
      '<a href="#/consulta/nova" class="tabbar-plus" aria-label="Nova consulta" data-act="novaConsulta" data-arg="foto">+</a>' +
      item('/emergencia', 'Emergência', ICO.cartao) +
      item('/perfil', 'Perfil', ICO.pessoa) +
      '</nav>';
  }

  /** Estado vazio (primeiro uso) */
  function blocoVazio() {
    return '<div class="vazio">' +
      '<p style="margin: 0; font-size: 15px; line-height: 1.5"><span style="display: block; font-family: \'Gloock\', serif; font-size: 24px; line-height: 1.15; margin-bottom: 6px">Nada por aqui ainda.</span>Comece pela última consulta: uma foto da receita já resolve.</p>' +
      '<a href="#/consulta/nova" class="btn-primario" data-act="novaConsulta" data-arg="foto" style="font-size: 15px; padding: 14px">+ Nova consulta</a>' +
      '</div>';
  }

  /* Data da consulta de hoje conforme a revisão (corrigida ou mantida) */
  function consultaAtual() {
    var r = S.revisao;
    var manteve2025 = r.salva && r.data === 'keep';
    var sel = r.salva ? r.sel : { par: true, ex: true, enc: true, med: true };
    return {
      salva: r.salva,
      ano: manteve2025 ? '2025' : '2026',
      dataCurta: manteve2025 ? '18/12/2025' : '18/12/2026',
      dataLonga: manteve2025 ? '18 DEZ 2025' : '18 DEZ 2026',
      sel: sel
    };
  }

  /* ========================================================================
     TELAS
     Cada tela: function(u) → HTML. "u" é o estado de interface da rota.
     ======================================================================== */
  var TELAS = {};
  var ACOES = {};

  /* ---------------------------- 01 · Landing ----------------------------- */
  TELAS.landing = function () {
    var u = ui('/', { papel: 'paciente' });
    var pro = u.papel === 'pro';
    function papelBtn(id, rotulo) {
      var on = u.papel === id;
      return '<button type="button" data-act="papelLanding" data-arg="' + id + '" aria-pressed="' + on + '" style="flex: 1; border: none; background: ' + (on ? '#0E4D5A' : 'transparent') + '; color: ' + (on ? '#FFFFFF' : '#13232A') + '; border-radius: 999px; padding: 11px; font-family: inherit; font-size: 14px; font-weight: ' + (on ? '700' : '500') + '; transition: background-color 180ms ease, color 180ms ease">' + rotulo + '</button>';
    }
    function passo(n, titulo, texto, destaque) {
      return '<div style="display: flex; flex-direction: column; gap: 14px">' +
        '<span style="width: 48px; height: 48px; border-radius: 999px; background: ' + (destaque ? '#F26A4B' : '#F6F7F4') + '; border: 2px solid ' + (destaque ? '#F26A4B' : '#0E4D5A') + '; display: flex; align-items: center; justify-content: center; font-family: \'Spline Sans Mono\', monospace; font-size: 14px; font-weight: 500; color: #13232A">' + n + '</span>' +
        '<h3 style="margin: 0; font-family: \'Gloock\', serif; font-weight: 400; font-size: 26px">' + titulo + '</h3>' +
        '<p style="margin: 0; font-size: 16px; line-height: 1.55; color: #52636B">' + texto + '</p></div>';
    }
    function recurso(letra, titulo, texto) {
      return '<div style="border-top: 1px solid #D7DFDE; padding: 22px 0; display: flex; gap: 20px"><span style="font-family: \'Spline Sans Mono\', monospace; font-size: 12px; color: #52636B; padding-top: 6px">' + letra + '</span><div style="display: flex; flex-direction: column; gap: 6px"><h3 style="margin: 0; font-family: \'Gloock\', serif; font-weight: 400; font-size: 24px">' + titulo + '</h3><p style="margin: 0; font-size: 15px; line-height: 1.55; color: #52636B">' + texto + '</p></div></div>';
    }
    function numero(n, texto) {
      return '<div style="border-top: 1px solid #13232A; padding-top: 18px; display: flex; flex-direction: column; gap: 10px"><span style="font-family: \'Gloock\', serif; font-size: 64px; line-height: 1; color: #0E4D5A">' + n + '</span><span style="font-size: 16px; line-height: 1.5">' + texto + '</span></div>';
    }
    var campo = 'font-family: inherit; font-size: 16px; padding: 13px 14px; border: 1px solid #7D8E92; border-radius: 12px; color: #13232A';
    var parceiro = '<div style="height: 56px; background: #FFFFFF; border: 1px dashed #7D8E92; color: #52636B; display: flex; align-items: center; justify-content: center; font-size: 12px">Logo parceiro</div>';

    return '' +
'<div style="background: #F6F7F4; color: #13232A; font-family: \'Schibsted Grotesk\', sans-serif">' +
  '<div style="background: #0E4D5A; color: #FFFFFF">' +
    '<div style="max-width: 1240px; margin: 0 auto; padding: 24px 32px; display: flex; flex-wrap: wrap; gap: 20px; align-items: center; justify-content: space-between; border-bottom: 1px solid rgba(255,255,255,0.18)">' +
      '<a href="#topo" style="display: flex; align-items: center; gap: 10px; color: #FFFFFF; text-decoration: none">' + logoSimbolo(32, '#FFFFFF') + wordmark(24) + '<span class="sr-only">Open Health, início</span></a>' +
      '<nav aria-label="Seções" style="display: flex; flex-wrap: wrap; gap: 28px; align-items: center; font-size: 15px">' +
        '<a href="#como" style="color: #C9D8DA; text-decoration: none">Como funciona</a>' +
        '<a href="#recursos" style="color: #C9D8DA; text-decoration: none">Recursos</a>' +
        '<a href="#profissionais" style="color: #C9D8DA; text-decoration: none">Para profissionais</a>' +
        '<a href="#/entrar" style="color: #FFFFFF; text-decoration: none; font-weight: 500">Entrar</a>' +
        '<a href="#cadastro" style="background: #FFFFFF; color: #0E4D5A; text-decoration: none; font-weight: 700; padding: 12px 22px; border-radius: 999px">Criar conta</a>' +
      '</nav>' +
    '</div>' +
    '<div id="topo" style="max-width: 1240px; margin: 0 auto; padding: 72px 32px 88px; display: flex; flex-wrap: wrap; gap: 56px; align-items: center">' +
      '<div style="flex: 1 1 520px; display: flex; flex-direction: column; gap: 28px">' +
        '<span style="font-family: \'Spline Sans Mono\', monospace; font-size: 12px; letter-spacing: 0.14em; color: #C9D8DA">SEU REGISTRO PESSOAL DE SAÚDE</span>' +
        '<h1 style="margin: 0; font-family: \'Gloock\', serif; font-weight: 400; font-size: clamp(44px, 6vw, 80px); line-height: 1.0; letter-spacing: -0.015em">Toda a sua história de saúde, num caderno que é só seu.</h1>' +
        '<p style="margin: 0; font-size: 19px; line-height: 1.55; color: #C9D8DA; max-width: 520px">Receita, exame e consulta num lugar só. Você chega preparado na próxima consulta e decide quem vê o quê, por quanto tempo.</p>' +
        '<div style="display: flex; flex-wrap: wrap; gap: 14px">' +
          '<a href="#cadastro" data-act="landingPapel" data-arg="paciente" style="background: #F26A4B; color: #13232A; text-decoration: none; font-weight: 700; font-size: 16px; padding: 16px 28px; border-radius: 999px">Criar minha conta grátis</a>' +
          '<a href="#profissionais" style="color: #FFFFFF; text-decoration: none; font-weight: 500; font-size: 16px; padding: 15px 26px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.45)">Sou profissional de saúde</a>' +
        '</div>' +
      '</div>' +
      '<div style="flex: 1 1 420px; aspect-ratio: 4 / 5; max-height: 560px; background: #13414B; border: 1px dashed rgba(255,255,255,0.35); color: #C9D8DA; display: flex; align-items: center; justify-content: center; font-size: 14px">Banner principal · imagem do produto</div>' +
    '</div>' +
  '</div>' +

  '<div style="max-width: 1240px; margin: 0 auto; padding: 72px 32px; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr)); gap: 40px">' +
    numero('76%', 'guardam exames em arquivos soltos, pastas ou acabam perdendo.') +
    numero('42%', 'de quem guarda assim já precisou refazer um exame.') +
    numero('4 de 5', 'profissionais ouvidos recebem pacientes sem os exames essenciais.') +
    '<span style="grid-column: 1 / -1; font-family: \'Spline Sans Mono\', monospace; font-size: 11px; letter-spacing: 0.08em; color: #52636B">PESQUISA OPEN HEALTH · AGO/2026 · 66 PACIENTES E 5 PROFISSIONAIS · AMOSTRA NÃO REPRESENTATIVA</span>' +
  '</div>' +

  '<div id="como" style="background: #FFFFFF; border-top: 1px solid #D7DFDE; border-bottom: 1px solid #D7DFDE">' +
    '<div style="max-width: 1240px; margin: 0 auto; padding: 80px 32px; display: flex; flex-direction: column; gap: 48px">' +
      '<div style="display: flex; flex-wrap: wrap; gap: 24px; justify-content: space-between; align-items: flex-end">' +
        '<h2 style="margin: 0; font-family: \'Gloock\', serif; font-weight: 400; font-size: clamp(36px, 4vw, 52px); line-height: 1.05; max-width: 640px">Do papel solto ao histórico que se explica sozinho.</h2>' +
        '<span style="font-family: \'Spline Sans Mono\', monospace; font-size: 12px; letter-spacing: 0.14em; color: #52636B">01 · COMO FUNCIONA</span>' +
      '</div>' +
      '<div style="position: relative">' +
        '<div style="position: absolute; left: 0; right: 0; top: 23px; height: 2px; background: #0E4D5A" aria-hidden="true"></div>' +
        '<div style="position: relative; display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 32px">' +
          passo(1, 'Reúna', 'Tire uma foto da receita ou do pedido. A gente sugere os dados, você confere.') +
          passo(2, 'Organize', 'Consultas e exames viram uma linha do tempo, com a evolução de cada exame em gráfico.') +
          passo(3, 'Prepare', 'Seu acompanhante inteligente sugere as perguntas certas para levar ao médico.') +
          passo(4, 'Compartilhe com seu médico', 'Um QR code libera o que você escolheu para o seu médico. Quando quiser, você revoga.', true) +
        '</div>' +
      '</div>' +
    '</div>' +
  '</div>' +

  '<div id="recursos" style="max-width: 1240px; margin: 0 auto; padding: 80px 32px; display: flex; flex-direction: column; gap: 40px">' +
    '<div style="display: flex; flex-wrap: wrap; gap: 24px; justify-content: space-between; align-items: flex-end">' +
      '<h2 style="margin: 0; font-family: \'Gloock\', serif; font-weight: 400; font-size: clamp(36px, 4vw, 52px); line-height: 1.05; max-width: 640px">Tudo o que a sua saúde precisa lembrar.</h2>' +
      '<span style="font-family: \'Spline Sans Mono\', monospace; font-size: 12px; letter-spacing: 0.14em; color: #52636B">02 · RECURSOS</span>' +
    '</div>' +
    '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr)); column-gap: 48px">' +
      recurso('A', 'Painel de saúde', 'O tratamento atual em primeiro lugar, com consultas, medicação e exames ligados a ele.') +
      recurso('B', 'Nova consulta em segundos', 'Por foto da receita, gravação (com consentimento) ou transcrição. Você revisa antes de salvar.') +
      recurso('C', 'Evolução dos exames', 'O mesmo exame ao longo do tempo, num gráfico simples, sempre com o laudo de origem.') +
      recurso('D', 'Acompanhante inteligente', 'Te ajuda a fazer as perguntas que fazem diferença. Não diagnostica: quem orienta é o seu médico.') +
      recurso('E', 'Seu médico, conectado', 'Vincule por QR code ou token. Ele lê o que você liberou e deixa anotações para você.') +
      recurso('F', 'Carteira de emergência', 'Alergias, medicamentos e contato de emergência num cartão que você controla.') +
    '</div>' +
  '</div>' +

  '<div id="profissionais" style="max-width: 1240px; margin: 0 auto; padding: 0 32px 80px; display: flex; flex-wrap: wrap; gap: 48px; align-items: center">' +
    '<div style="flex: 1 1 460px; aspect-ratio: 16 / 10; background: #E7ECEA; border: 1px dashed #7D8E92; color: #52636B; display: flex; align-items: center; justify-content: center; font-size: 14px">Banner · área do profissional</div>' +
    '<div style="flex: 1 1 380px; display: flex; flex-direction: column; gap: 18px">' +
      '<span style="font-family: \'Spline Sans Mono\', monospace; font-size: 12px; letter-spacing: 0.14em; color: #52636B">03 · PARA PROFISSIONAIS</span>' +
      '<h2 style="margin: 0; font-family: \'Gloock\', serif; font-weight: 400; font-size: clamp(32px, 3.4vw, 44px); line-height: 1.08">Menos tempo reconstruindo histórico. Mais tempo de consulta.</h2>' +
      '<p style="margin: 0; font-size: 17px; line-height: 1.55; color: #52636B">Agenda do dia, pacientes com exames em andamento e um painel financeiro enxuto. O paciente compartilha, você lê com origem e data de cada informação.</p>' +
      '<a href="#cadastro" data-act="landingPapel" data-arg="pro" style="align-self: flex-start; color: #0E4D5A; font-weight: 700; text-decoration: none; border-bottom: 2px solid #0E4D5A; padding-bottom: 2px">Criar conta profissional</a>' +
    '</div>' +
  '</div>' +

  '<div style="border-top: 1px solid #D7DFDE; border-bottom: 1px solid #D7DFDE">' +
    '<div style="max-width: 1240px; margin: 0 auto; padding: 36px 32px; display: flex; flex-wrap: wrap; gap: 32px; align-items: center; justify-content: space-between">' +
      '<span style="font-family: \'Spline Sans Mono\', monospace; font-size: 12px; letter-spacing: 0.14em; color: #52636B">PARCEIROS</span>' +
      '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 20px; flex: 1 1 640px">' + parceiro + parceiro + parceiro + parceiro + parceiro + '</div>' +
    '</div>' +
  '</div>' +

  '<div id="cadastro" style="max-width: 1240px; margin: 0 auto; padding: 88px 32px; display: flex; flex-wrap: wrap; gap: 56px">' +
    '<div style="flex: 1 1 420px; display: flex; flex-direction: column; gap: 18px">' +
      '<span style="font-family: \'Spline Sans Mono\', monospace; font-size: 12px; letter-spacing: 0.14em; color: #52636B">04 · COMECE AGORA</span>' +
      '<h2 style="margin: 0; font-family: \'Gloock\', serif; font-weight: 400; font-size: clamp(36px, 4vw, 56px); line-height: 1.02">Abra o seu caderno. Leva um minuto.</h2>' +
      '<p style="margin: 0; font-size: 17px; line-height: 1.55; color: #52636B; max-width: 440px">Seus dados são seus. Nada é compartilhado sem a sua escolha, e você pode revogar qualquer acesso.</p>' +
    '</div>' +
    '<form aria-label="Criar conta (simulado)" style="flex: 1 1 min(420px, 100%); background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 24px; padding: 32px; display: flex; flex-direction: column; gap: 18px">' +
      '<div style="display: flex; gap: 8px; background: #F6F7F4; border-radius: 999px; padding: 4px" role="group" aria-label="Tipo de conta">' +
        papelBtn('paciente', 'Sou paciente') + papelBtn('pro', 'Sou profissional') +
      '</div>' +
      '<label style="display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 500">Nome<input type="text" autocomplete="off" value="' + (pro ? 'Dra. Helena Prado' : 'Marina Exemplo') + '" style="' + campo + '"></label>' +
      '<label style="display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 500">E-mail<input type="email" autocomplete="off" value="' + (pro ? 'helena@exemplo.com' : 'marina@exemplo.com') + '" style="' + campo + '"></label>' +
      '<label style="display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 500">Senha<input type="password" autocomplete="off" value="demo1234" aria-describedby="senha-dica" style="' + campo + '"><span id="senha-dica" style="font-size: 13px; font-weight: 400; color: #52636B">Mínimo de 8 caracteres.</span></label>' +
      '<a href="' + (pro ? '#/pro' : '#/painel') + '" class="btn-primario">Criar minha conta</a>' +
      '<span style="font-size: 13px; line-height: 1.5; color: #2A5FA8; border-top: 1px solid #D7DFDE; padding-top: 14px">Protótipo acadêmico: use só dados fictícios. Nenhuma informação é enviada.</span>' +
    '</form>' +
  '</div>' +

  '<footer style="background: #13232A; color: #C9D8DA">' +
    '<div style="max-width: 1240px; margin: 0 auto; padding: 40px 32px 88px; display: flex; flex-wrap: wrap; gap: 24px; justify-content: space-between; align-items: center; font-size: 13px; line-height: 1.5">' +
      '<span style="font-family: \'Familjen Grotesk\', sans-serif; font-size: 20px; color: #FFFFFF"><b style="font-weight: 700">open</b> <span style="font-weight: 600">health</span></span>' +
      '<span style="max-width: 620px">Open Health é um registro pessoal de saúde. Não é prontuário oficial, não faz diagnóstico e não substitui orientação profissional. Em emergência, ligue 192.</span>' +
    '</div>' +
  '</footer>' +
'</div>';
  };
  ACOES.papelLanding = function (arg) { mudarUI('/', function (u) { u.papel = arg; }); };
  ACOES.landingPapel = function (arg) {
    ui('/', { papel: 'paciente' }).papel = arg;
    render(false);
    rolarPara('cadastro');
  };

  /* ------------------------ 02 · Cadastro / entrar ----------------------- */
  TELAS.entrar = function () {
    var u = ui('/entrar', { modo: 'signup', papel: 'paciente' });
    var login = u.modo === 'login';
    var pro = u.papel === 'pro';
    function aba(id, rotulo) {
      var on = u.modo === id;
      return '<button type="button" data-act="modoEntrar" data-arg="' + id + '" aria-pressed="' + on + '" style="flex: 1; background: none; border: none; border-bottom: 2px solid ' + (on ? '#0E4D5A' : 'transparent') + '; margin-bottom: -1px; padding: 12px 4px; font-family: inherit; font-size: 15px; font-weight: ' + (on ? '700' : '500') + '; color: ' + (on ? '#13232A' : '#52636B') + '">' + rotulo + '</button>';
    }
    var campo = 'font-family: inherit; font-size: 16px; padding: 12px 14px; border: 1px solid #7D8E92; border-radius: 12px; color: #13232A; background: #FFFFFF';
    return '' +
'<div class="screen">' +
  '<div style="background: #0E4D5A; color: #FFFFFF; padding: 28px 24px 32px; display: flex; flex-direction: column; gap: 28px">' +
    '<div style="display: flex; justify-content: space-between; align-items: center">' +
      '<a href="#/" style="display: flex; align-items: center; gap: 8px; color: #FFFFFF; text-decoration: none">' + logoSimbolo(26, '#FFFFFF') + wordmark(19) + '<span class="sr-only">Voltar para a página inicial</span></a>' +
      '<span class="selo selo-claro">DEMO · FICTÍCIO</span>' +
    '</div>' +
    '<h1 style="margin: 0; font-family: \'Gloock\', serif; font-weight: 400; font-size: 38px; line-height: 1.05">' + (login ? 'Que bom te ver de volta.' : 'Abra o seu caderno de saúde.') + '</h1>' +
  '</div>' +
  '<form aria-label="' + (login ? 'Entrar (simulado)' : 'Criar conta (simulado)') + '" style="padding: 24px; display: flex; flex-direction: column; gap: 16px; flex-grow: 1">' +
    '<div style="display: flex; border-bottom: 1px solid #D7DFDE" role="group" aria-label="Criar conta ou entrar">' + aba('signup', 'Criar conta') + aba('login', 'Entrar') + '</div>' +
    pilulas([
      { rotulo: 'Sou paciente', act: 'papelEntrar', arg: 'paciente', on: !pro },
      { rotulo: 'Sou profissional', act: 'papelEntrar', arg: 'pro', on: pro }
    ]) +
    se(!login, '<label style="display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 500">Nome<input type="text" autocomplete="off" value="' + (pro ? 'Dra. Helena Prado' : 'Marina Exemplo') + '" style="' + campo + '"></label>') +
    '<label style="display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 500">E-mail<input type="email" autocomplete="off" value="' + (pro ? 'helena@exemplo.com' : 'marina@exemplo.com') + '" style="' + campo + '"></label>' +
    '<label style="display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 500">Senha<input type="password" autocomplete="off" value="demo1234" style="' + campo + '"></label>' +
    '<a href="' + (pro ? '#/pro' : '#/painel') + '" class="btn-primario" style="margin-top: 6px">' + (login ? 'Entrar' : 'Criar minha conta') + '</a>' +
    '<a href="#/painel" style="text-align: center; color: #0E4D5A; font-weight: 500; font-size: 14px; text-decoration: none; padding: 6px">Explorar com a conta demo da Marina</a>' +
    '<span style="margin-top: auto; font-size: 12px; line-height: 1.5; color: #52636B; border-top: 1px solid #D7DFDE; padding-top: 14px">Protótipo acadêmico. Use só dados fictícios: nada é enviado nem armazenado fora do seu navegador.</span>' +
  '</form>' +
'</div>';
  };
  ACOES.modoEntrar = function (arg) { mudarUI('/entrar', function (u) { u.modo = arg; }); };
  ACOES.papelEntrar = function (arg) { mudarUI('/entrar', function (u) { u.papel = arg; }); };

  /* @@TELAS_PACIENTE@@ */

  /* @@TELAS_PROFISSIONAL@@ */

  /* ========================================================================
     Rotas
     ======================================================================== */
  var ROTAS = {
    '/':                 { tela: 'landing',     titulo: 'Open Health — Seu registro pessoal de saúde', layout: 'full',  area: 'landing' },
    '/entrar':           { tela: 'entrar',      titulo: 'Cadastro e entrada — Open Health',            layout: 'phone', area: 'paciente' },
    '/painel':           { tela: 'painel',      titulo: 'Painel do paciente — Open Health',            layout: 'phone', area: 'paciente' },
    '/consulta/nova':    { tela: 'novaConsulta',titulo: 'Nova consulta — Open Health',                 layout: 'phone', area: 'paciente' },
    '/consulta/revisar': { tela: 'revisar',     titulo: 'Revisar dados extraídos — Open Health',       layout: 'phone', area: 'paciente' },
    '/consulta':         { tela: 'consulta',    titulo: 'Detalhe da consulta — Open Health',           layout: 'phone', area: 'paciente' },
    '/acompanhante':     { tela: 'acompanhante',titulo: 'Acompanhante inteligente — Open Health',      layout: 'phone', area: 'paciente' },
    '/historico':        { tela: 'historico',   titulo: 'Histórico — Open Health',                     layout: 'phone', area: 'paciente' },
    '/exame':            { tela: 'exame',       titulo: 'Detalhe do exame — Open Health',              layout: 'phone', area: 'paciente' },
    '/perfil':           { tela: 'perfil',      titulo: 'Perfil do paciente — Open Health',            layout: 'phone', area: 'paciente' },
    '/emergencia':       { tela: 'carteira',    titulo: 'Carteira de emergência — Open Health',        layout: 'phone', area: 'paciente' },
    '/pro':              { tela: 'proPainel',   titulo: 'Painel do profissional — Open Health',        layout: 'full',  area: 'pro' },
    '/pro/consulta':     { tela: 'proConsulta', titulo: 'Consulta do profissional — Open Health',      layout: 'full',  area: 'pro' },
    '/pro/perfil':       { tela: 'proPerfil',   titulo: 'Perfil do profissional — Open Health',        layout: 'full',  area: 'pro' },
    '/pro/financeiro':   { tela: 'proFinanceiro', titulo: 'Painel financeiro — Open Health',           layout: 'full',  area: 'pro' }
  };

  function caminhoAtual() {
    var h = window.location.hash || '';
    if (h === '' || h === '#' || h === '#/') return '/';
    if (h.indexOf('#/') !== 0) return '/';            // âncora da landing (#como etc.)
    var p = h.slice(1).split('?')[0];
    if (p.length > 1 && p.charAt(p.length - 1) === '/') p = p.slice(0, -1);
    return ROTAS[p] ? p : '/';
  }

  function ir(hash) {
    if (window.location.hash === hash) render(true);
    else window.location.hash = hash;
  }

  /* ========================================================================
     Renderização
     ======================================================================== */
  var appEl, viewEl, deviceEl, barraEl;
  var rotaRenderizada = null;

  function chaveFoco(el) {
    var alvo = el && el.closest ? el.closest('[data-act],[data-foco]') : null;
    if (!alvo) return null;
    return alvo.getAttribute('data-foco')
      ? '[data-foco="' + alvo.getAttribute('data-foco') + '"]'
      : '[data-act="' + alvo.getAttribute('data-act') + '"][data-arg="' + (alvo.getAttribute('data-arg') || '') + '"]';
  }

  function render(trocouTela) {
    var caminho = caminhoAtual();
    var rota = ROTAS[caminho];
    if (rotaRenderizada !== caminho) trocouTela = true;

    // guarda o foco atual para devolvê-lo depois de redesenhar a mesma tela
    var seletorFoco = trocouTela ? null : chaveFoco(document.activeElement);

    appEl.className = 'layout-' + rota.layout;
    var fn = TELAS[rota.tela];
    var conteudo;
    try {
      conteudo = fn ? fn() : '';
    } catch (erro) {
      // nunca deixa a demo em branco
      if (window.console) console.error(erro);
      conteudo = '<div class="screen" style="padding: 24px"><h1 style="font-family: \'Gloock\', serif; font-weight: 400">Algo saiu do roteiro.</h1><p>Use "Reiniciar demo" na barra de demonstração.</p></div>';
    }
    viewEl.innerHTML = conteudo;

    if (trocouTela) {
      rotaRenderizada = caminho;
      document.title = rota.titulo;
      var raiz = viewEl.firstElementChild;
      if (raiz && !reduzMovimento) raiz.classList.add('entra');
      if (deviceEl) deviceEl.scrollTop = 0;
      window.scrollTo(0, 0);
      if (!primeiraRenderizacao) {
        var h1 = viewEl.querySelector('h1');
        if (h1) {
          h1.setAttribute('tabindex', '-1');
          try { h1.focus({ preventScroll: true }); } catch (e) { h1.focus(); }
        }
      }
    } else if (seletorFoco) {
      var el = viewEl.querySelector(seletorFoco);
      if (el) { try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); } }
    }
    primeiraRenderizacao = false;
    atualizarBarra(rota);
  }
  var primeiraRenderizacao = true;

  function rolarPara(id) {
    var alvo = document.getElementById(id);
    if (!alvo) return false;
    alvo.scrollIntoView({ behavior: reduzMovimento ? 'auto' : 'smooth', block: 'start' });
    if (!alvo.hasAttribute('tabindex')) alvo.setAttribute('tabindex', '-1');
    try { alvo.focus({ preventScroll: true }); } catch (e) { /* ok */ }
    return true;
  }

  /* ========================================================================
     Barra de demo (fixa no canto)
     ======================================================================== */
  function montarBarra() {
    barraEl.innerHTML = '' +
      '<div class="demo-bar-inner">' +
        '<button type="button" class="demo-toggle" aria-expanded="false" aria-controls="demo-colapsavel" data-demo="toggle">Demo</button>' +
        '<span class="demo-colapsavel" id="demo-colapsavel">' +
          '<span class="demo-selo">Demo · dados fictícios</span>' +
          '<nav aria-label="Atalhos da demo" style="display: contents">' +
            '<a href="#/painel" data-area="paciente">Paciente</a>' +
            '<a href="#/pro" data-area="pro">Profissional</a>' +
            '<a href="#/" data-area="landing">Landing</a>' +
          '</nav>' +
          '<span class="demo-sep" aria-hidden="true"></span>' +
          '<button type="button" class="demo-reset" aria-expanded="false" aria-controls="demo-menu" data-demo="menu">Reiniciar demo</button>' +
        '</span>' +
      '</div>' +
      '<div class="demo-menu" id="demo-menu" hidden>' +
        '<p>Volta todas as telas ao começo. Escolha o ponto de partida:</p>' +
        '<button type="button" data-demo="reset" data-seed="cheio"><b>Histórico preenchido</b><span>Marina com tratamento, consultas e exames</span></button>' +
        '<button type="button" data-demo="reset" data-seed="vazio"><b>Primeiro uso (vazio)</b><span>Conta nova, sem nada registrado</span></button>' +
      '</div>';
  }

  function atualizarBarra(rota) {
    var links = barraEl.querySelectorAll('a[data-area]');
    for (var i = 0; i < links.length; i++) {
      if (links[i].getAttribute('data-area') === rota.area) links[i].setAttribute('aria-current', 'true');
      else links[i].removeAttribute('aria-current');
    }
  }

  function abrirMenu(abrir) {
    var menu = document.getElementById('demo-menu');
    var btn = barraEl.querySelector('[data-demo="menu"]');
    menu.hidden = !abrir;
    btn.setAttribute('aria-expanded', abrir ? 'true' : 'false');
    if (abrir) { var p = menu.querySelector('button'); if (p) p.focus(); }
  }

  function reiniciar(seed) {
    S = estadoInicial(seed);
    persistir();
    UI = {};
    abrirMenu(false);
    barraEl.classList.remove('aberta');
    toast(seed === 'vazio' ? 'Demo reiniciada · primeiro uso' : 'Demo reiniciada · histórico preenchido');
    ir('#/painel');
  }

  /* ========================================================================
     Eventos (delegação)
     ======================================================================== */
  function aoClicar(e) {
    // Barra de demo
    var demo = e.target.closest('[data-demo]');
    if (demo) {
      var tipo = demo.getAttribute('data-demo');
      if (tipo === 'toggle') {
        var aberta = barraEl.classList.toggle('aberta');
        demo.setAttribute('aria-expanded', aberta ? 'true' : 'false');
        if (!aberta) abrirMenu(false);
      } else if (tipo === 'menu') {
        abrirMenu(document.getElementById('demo-menu').hidden);
      } else if (tipo === 'reset') {
        reiniciar(demo.getAttribute('data-seed'));
      }
      return;
    }
    // fecha o menu de reinício ao clicar fora
    var menu = document.getElementById('demo-menu');
    if (menu && !menu.hidden && !e.target.closest('#demo-bar')) abrirMenu(false);
    if (e.target.closest('#demo-bar a')) { barraEl.classList.remove('aberta'); }

    // Ações das telas
    var alvo = e.target.closest('[data-act]');
    if (alvo && !alvo.disabled && alvo.getAttribute('aria-disabled') !== 'true') {
      var acao = ACOES[alvo.getAttribute('data-act')];
      if (acao) {
        var deixaNavegar = acao(alvo.getAttribute('data-arg'), alvo, e) === true;
        if (!deixaNavegar) e.preventDefault();
        return;
      }
    }

    // Âncoras internas (#como, #cadastro…) não podem disputar com o roteador
    var a = e.target.closest('a[href]');
    if (a) {
      var href = a.getAttribute('href');
      if (href.charAt(0) === '#' && href.indexOf('#/') !== 0) {
        e.preventDefault();
        var id = href.slice(1);
        if (a.hasAttribute('data-skip')) { viewEl.focus(); return; }
        if (!rolarPara(id)) toast(a.getAttribute('data-toast') || 'Não disponível na demo');
      }
    }
  }

  function aoTeclar(e) {
    if (e.key === 'Escape') {
      var menu = document.getElementById('demo-menu');
      if (menu && !menu.hidden) { abrirMenu(false); barraEl.querySelector('[data-demo="menu"]').focus(); }
    }
    if (e.key === 'Enter' && e.target.hasAttribute && e.target.hasAttribute('data-enter')) {
      e.preventDefault();
      var acao = ACOES[e.target.getAttribute('data-enter')];
      if (acao) acao(null, e.target, e);
    }
  }

  function aoAlterar(e) {
    var el = e.target;
    var nome = el.getAttribute && el.getAttribute('data-change');
    if (nome && ACOES[nome]) ACOES[nome](el.type === 'checkbox' ? el.checked : el.value, el, e);
  }
  function aoDigitar(e) {
    var el = e.target;
    var nome = el.getAttribute && el.getAttribute('data-input');
    if (nome && ACOES[nome]) ACOES[nome](el.value, el, e);
  }

  /* ========================================================================
     Início
     ======================================================================== */
  function iniciar() {
    appEl = document.getElementById('app');
    viewEl = document.getElementById('view');
    deviceEl = document.getElementById('device');
    barraEl = document.getElementById('demo-bar');
    toastEl = document.getElementById('toast');
    montarBarra();

    document.addEventListener('click', aoClicar);
    document.addEventListener('keydown', aoTeclar);
    document.addEventListener('change', aoAlterar);
    document.addEventListener('input', aoDigitar);
    // nenhum formulário da demo envia nada
    document.addEventListener('submit', function (e) { e.preventDefault(); });

    window.addEventListener('hashchange', function () {
      var h = window.location.hash;
      if (h && h.indexOf('#/') !== 0 && h.length > 1) {    // âncora digitada na URL
        if (rotaRenderizada !== '/') render(true);
        rolarPara(h.slice(1));
        return;
      }
      render(true);
    });

    // Duas abas abertas (paciente e profissional): o estado se sincroniza
    window.addEventListener('storage', function (e) {
      if (e.key === CHAVE) { S = carregar(); render(false); }
    });

    render(true);
    var h = window.location.hash;
    if (h && h.indexOf('#/') !== 0 && h.length > 1) rolarPara(h.slice(1));
  }

  // Exposto só para os testes automatizados
  window.OH_APP = { estado: function () { return S; }, ir: ir, reiniciar: reiniciar, rotas: Object.keys(ROTAS) };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
