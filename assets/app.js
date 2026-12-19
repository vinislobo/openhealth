/* ==========================================================================
   Open Health — app web (SPA estática, sem build)
   - Rotas por hash (#/painel, #/pro/consulta…), uma por tela aprovada.
   - Estado compartilhado em localStorage (chave "openhealth-estado"), com
     fallback em memória quando o navegador bloqueia o armazenamento.
   - Leitura de receita, gravação, acompanhante, QR/token, SOS e agenda seguem
     um roteiro local (ver README, "Como funciona por dentro"). Nenhuma chamada
     de rede além das fontes.
   ========================================================================== */
(function () {
  'use strict';

  var D = window.OH_DATA;
  var CHAVE = 'openhealth-estado';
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
      duvidas: [],                                     // dúvidas digitadas que viraram pergunta
      semResposta: false,                              // "Deixar na lista" (depois da consulta)
      carteira: { ativa: true, on: { al: true, med: true, cond: true, sang: true, cont: true, end: false } },
      agenda: { g: false, o: false },
      perfil: 'marina',                                // perfil exibido no painel: 'marina' | 'theo' (R1.7)
      saudeMental: false,                              // incluir saúde mental no compartilhamento (privado por padrão, R1.8)
      conta: null,                                     // conta criada no cadastro: { nome } (R1.9)
      passos: { carteira: false, documento: false, checkup: false },  // primeiros passos (R1.9)
      carteiraNova: null                               // carteira montada por quem começou do zero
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

  /* Microinteração: blocos com a classe "revela" só aparecem com fade quando
     a mudança troca o conteúdo (aba, modo, vínculo); nos demais redesenhos
     a classe é removida para nada "piscar". */
  var revelarAgora = false;

  /** Altera o estado, salva e redesenha a tela atual */
  function mudar(fn, animar) { fn(S); persistir(); revelarAgora = !!animar; render(false); }

  /* Estado de interface (não persistido): abas, modos, rascunhos */
  var UI = {};
  function ui(rota, padrao) {
    if (!UI[rota]) UI[rota] = padrao ? JSON.parse(JSON.stringify(padrao)) : {};
    return UI[rota];
  }
  function mudarUI(rota, fn) { fn(ui(rota)); revelarAgora = true; render(false); }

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
  /**
   * Logo Open Health: um único componente para todo o produto (R1.2).
   * Símbolo "O que se fecha" (anel aberto + ponto coral) + wordmark "open health"
   * em Funnel Display 600, tracking −0,03em.
   *   o.tema    'claro' (anel petróleo, nome escuro) | 'escuro' (anel e nome brancos)
   *   o.simbolo tamanho da caixa do símbolo em px (viewBox 48; o anel visível ocupa ~80%)
   *   o.nome    tamanho do nome em px; 0 = só o símbolo
   *   o.rotulo  texto para leitor de tela (o desenho é decorativo)
   * Proporção: o anel visível fica ~1,3–1,6× a altura das maiúsculas do nome
   * (o círculo fino pede um pouco mais de altura para equilibrar opticamente);
   * o espaço entre símbolo e nome é ~0,35× a altura visível do símbolo.
   */
  function logo(o) {
    o = o || {};
    var tam = o.simbolo || 32;
    var anel = o.tema === 'escuro' ? '#FFFFFF' : '#0E4D5A';
    var cor = o.tema === 'escuro' ? '#FFFFFF' : '#13232A';
    var visivel = tam * 38.5 / 48, folga = tam * 4.75 / 48;
    var gap = Math.max(0, Math.round(0.35 * visivel - folga));
    var svg = '<svg width="' + tam + '" height="' + tam + '" viewBox="0 0 48 48" aria-hidden="true" focusable="false" style="flex-shrink: 0; display: block"><path d="M40 24 A16 16 0 1 1 32 10.14" fill="none" stroke="' + anel + '" stroke-width="6.5" stroke-linecap="round"></path><circle cx="37.86" cy="16" r="5" fill="#F26A4B"></circle></svg>';
    var nome = o.nome
      ? '<span aria-hidden="true" style="font-family: var(--f-titulo); font-weight: 600; font-size: ' + o.nome + 'px; letter-spacing: -0.03em; line-height: 1; color: ' + cor + '; white-space: nowrap; position: relative; top: -0.06em">open health</span>'
      : '';
    return '<span class="oh-logo" style="display: inline-flex; align-items: center; gap: ' + gap + 'px">' + svg + nome +
      (o.rotulo ? '<span class="sr-only">' + o.rotulo + '</span>' : '') + '</span>';
  }
  function selo(txt, claro) { return '<span class="selo' + (claro ? ' selo-claro' : '') + '">' + txt + '</span>'; }

  var ICO = {
    cadeado: '<svg width="14" height="14" style="flex-shrink: 0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg>',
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

  /** Botão de voltar, topo padrão das telas internas do paciente (direita opcional) */
  function topoVoltar(href, direita) {
    return '<div style="padding: 18px 16px 0; display: flex; justify-content: space-between; align-items: center; min-height: 62px">' +
      '<a href="' + href + '" aria-label="Voltar" class="icon-btn">' + ICO.voltar + '</a>' +
      (direita || '') + '</div>';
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
      '<p style="margin: 0; font-size: 15px; line-height: 1.5"><span style="display: block; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 24px; line-height: 1.15; margin-bottom: 6px">Nada por aqui ainda.</span> Comece pela última consulta: uma foto da receita já resolve.</p>' +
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
    var menu = !!u.menu;   // menu do topo no celular
    function papelBtn(id, rotulo) {
      var on = u.papel === id;
      return '<button type="button" data-act="papelLanding" data-arg="' + id + '" aria-pressed="' + on + '" style="flex: 1; border: none; background: ' + (on ? '#0E4D5A' : 'transparent') + '; color: ' + (on ? '#FFFFFF' : '#13232A') + '; border-radius: 999px; padding: 11px; font-family: inherit; font-size: 14px; font-weight: ' + (on ? '700' : '500') + '; transition: background-color 180ms ease, color 180ms ease">' + rotulo + '</button>';
    }
    function passo(n, titulo, texto, destaque) {
      return '<li class="lp-passo" style="display: flex; flex-direction: column; gap: 14px">' +
        '<span style="width: 48px; height: 48px; border-radius: 999px; background: ' + (destaque ? '#F26A4B' : '#F6F7F4') + '; border: 2px solid ' + (destaque ? '#F26A4B' : '#0E4D5A') + '; display: flex; align-items: center; justify-content: center; font-family: var(--f-ui); font-size: 14px; font-weight: 500; color: #13232A">' + n + '</span>' +
        '<h3 style="margin: 0; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 26px">' + titulo + '</h3>' +
        '<p style="margin: 0; font-size: 16px; line-height: 1.55; color: #52636B">' + texto + '</p></li>';
    }
    function recurso(letra, titulo, texto) {
      return '<div style="border-top: 1px solid #D7DFDE; padding: 22px 0; display: flex; gap: 20px"><span style="font-family: var(--f-ui); font-size: 12px; color: #52636B; padding-top: 6px">' + letra + '</span><div style="display: flex; flex-direction: column; gap: 6px"><h3 style="margin: 0; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 24px">' + titulo + '</h3><p style="margin: 0; font-size: 15px; line-height: 1.55; color: #52636B">' + texto + '</p></div></div>';
    }
    function numero(n, texto) {
      return '<div style="border-top: 1px solid #13232A; padding-top: 18px; display: flex; flex-direction: column; gap: 10px"><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 64px; line-height: 1; color: #0E4D5A">' + n + '</span><span style="font-size: 16px; line-height: 1.5">' + texto + '</span></div>';
    }
    var campo = 'font-family: inherit; font-size: 16px; padding: 13px 14px; border: 1px solid #7D8E92; border-radius: 12px; color: #13232A';
    var parceiro = '<div style="height: 56px; background: #FFFFFF; border: 1px dashed #7D8E92; color: #52636B; display: flex; align-items: center; justify-content: center; font-size: 12px">Logo parceiro</div>';

    return '' +
'<div style="background: #F6F7F4; color: #13232A; font-family: var(--f-ui)">' +
  '<div style="background: #0E4D5A; color: #FFFFFF">' +
    '<header class="lp-topo" style="max-width: 1240px; margin: 0 auto; padding: 20px var(--lp-x); display: flex; flex-wrap: wrap; gap: 16px 20px; align-items: center; justify-content: space-between; border-bottom: 1px solid rgba(255,255,255,0.18)">' +
      '<a href="#topo" style="display: flex; align-items: center; text-decoration: none">' + logo({ tema: 'escuro', simbolo: 36, nome: 26, rotulo: 'Open Health, início' }) + '</a>' +
      '<button type="button" class="lp-menu-btn" data-act="menuLanding" aria-expanded="' + menu + '" aria-controls="lp-nav">' + (menu ? 'Fechar' : 'Menu') + '</button>' +
      '<nav id="lp-nav" class="lp-nav' + (menu ? ' aberto' : '') + '" aria-label="Seções">' +
        '<a href="#como" style="color: #C9D8DA; text-decoration: none">Como funciona</a>' +
        '<a href="#recursos" style="color: #C9D8DA; text-decoration: none">Recursos</a>' +
        '<a href="#profissionais" style="color: #C9D8DA; text-decoration: none">Para profissionais</a>' +
        '<a href="#/entrar" style="color: #FFFFFF; text-decoration: none; font-weight: 500">Entrar</a>' +
        '<a href="#cadastro" class="lp-nav-cta" style="background: #FFFFFF; color: #0E4D5A; text-decoration: none; font-weight: 600; padding: 12px 22px; border-radius: 999px">Criar conta</a>' +
      '</nav>' +
    '</header>' +
    '<div id="topo" style="max-width: 1240px; margin: 0 auto; padding: var(--lp-topo) var(--lp-x) 88px; display: flex; flex-wrap: wrap; gap: 56px; align-items: center">' +
      '<div style="flex: 1 1 min(520px, 100%); min-width: 0; display: flex; flex-direction: column; gap: 28px">' +
        '<span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; color: #C9D8DA">SEU REGISTRO PESSOAL DE SAÚDE</span>' +
        '<h1 style="margin: 0; font-family: var(--f-titulo); font-weight: 600; font-size: clamp(38px, 10.5vw, 80px); line-height: 1.0; letter-spacing: -0.025em; overflow-wrap: break-word">Toda a sua história de saúde, num caderno que é só seu.</h1>' +
        '<p style="margin: 0; font-size: 19px; line-height: 1.55; color: #C9D8DA; max-width: 520px">Receita, exame e consulta num lugar só. Você chega preparado na próxima consulta e decide quem vê o quê, por quanto tempo.</p>' +
        '<div class="lp-ctas" style="display: flex; flex-wrap: wrap; gap: 14px">' +
          '<a href="#cadastro" data-act="landingPapel" data-arg="paciente" style="background: #F26A4B; color: #13232A; text-decoration: none; font-weight: 600; font-size: 16px; padding: 16px 28px; border-radius: 999px">Criar minha conta grátis</a>' +
          '<a href="#profissionais" style="color: #FFFFFF; text-decoration: none; font-weight: 500; font-size: 16px; padding: 15px 26px; border-radius: 999px; border: 1px solid rgba(255,255,255,0.45)">Sou profissional de saúde</a>' +
        '</div>' +
      '</div>' +
      '<div class="lp-banner" style="flex: 1 1 min(420px, 100%); aspect-ratio: 4 / 5; max-height: 560px; background: #13414B; border: 1px dashed rgba(255,255,255,0.35); color: #C9D8DA; display: flex; align-items: center; justify-content: center; font-size: 14px">Banner principal · imagem do produto</div>' +
    '</div>' +
  '</div>' +

  '<div style="max-width: 1240px; margin: 0 auto; padding: var(--lp-y) var(--lp-x); display: grid; grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr)); gap: 40px">' +
    numero('76%', 'guardam exames em arquivos soltos, pastas ou acabam perdendo.') +
    numero('42%', 'de quem guarda assim já precisou refazer um exame.') +
    numero('4 de 5', 'profissionais ouvidos recebem pacientes sem os exames essenciais.') +
    '<span style="grid-column: 1 / -1; font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; color: #52636B">PESQUISA OPEN HEALTH · AGO/2026 · 66 PACIENTES E 5 PROFISSIONAIS · AMOSTRA NÃO REPRESENTATIVA</span>' +
  '</div>' +

  '<div id="como" style="background: #FFFFFF; border-top: 1px solid #D7DFDE; border-bottom: 1px solid #D7DFDE">' +
    '<div style="max-width: 1240px; margin: 0 auto; padding: var(--lp-y) var(--lp-x); display: flex; flex-direction: column; gap: 48px">' +
      '<div style="display: flex; flex-wrap: wrap; gap: 24px; justify-content: space-between; align-items: flex-end">' +
        '<h2 style="margin: 0; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: clamp(36px, 4vw, 52px); line-height: 1.05; max-width: 640px">Do papel solto ao histórico que se explica sozinho.</h2>' +
        '<span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; color: #52636B">01 · COMO FUNCIONA</span>' +
      '</div>' +
      '<div style="position: relative">' +
        '<div class="lp-fio" style="position: absolute; left: 0; right: 0; top: 23px; height: 2px; background: #0E4D5A" aria-hidden="true"></div>' +
        '<ol class="lp-passos" style="position: relative; list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 32px">' +
          passo(1, 'Reúna', 'Tire uma foto da receita ou do pedido. A gente sugere os dados, você confere.') +
          passo(2, 'Organize', 'Consultas e exames viram uma linha do tempo, com a evolução de cada exame em gráfico.') +
          passo(3, 'Prepare', 'Seu acompanhante inteligente sugere as perguntas certas para levar ao médico.') +
          passo(4, 'Compartilhe com seu médico', 'Um QR code libera o que você escolheu para o seu médico. Quando quiser, você revoga.', true) +
        '</ol>' +
      '</div>' +
    '</div>' +
  '</div>' +

  '<div id="recursos" style="max-width: 1240px; margin: 0 auto; padding: var(--lp-y) var(--lp-x); display: flex; flex-direction: column; gap: 40px">' +
    '<div style="display: flex; flex-wrap: wrap; gap: 24px; justify-content: space-between; align-items: flex-end">' +
      '<h2 style="margin: 0; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: clamp(36px, 4vw, 52px); line-height: 1.05; max-width: 640px">Tudo o que a sua saúde precisa lembrar.</h2>' +
      '<span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; color: #52636B">02 · RECURSOS</span>' +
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

  '<div id="profissionais" style="max-width: 1240px; margin: 0 auto; padding: 0 var(--lp-x) var(--lp-y); display: flex; flex-wrap: wrap; gap: 48px; align-items: center">' +
    '<div style="flex: 1 1 min(460px, 100%); aspect-ratio: 16 / 10; background: #E7ECEA; border: 1px dashed #7D8E92; color: #52636B; display: flex; align-items: center; justify-content: center; font-size: 14px">Banner · área do profissional</div>' +
    '<div style="flex: 1 1 min(380px, 100%); min-width: 0; display: flex; flex-direction: column; gap: 18px">' +
      '<span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; color: #52636B">03 · PARA PROFISSIONAIS</span>' +
      '<h2 style="margin: 0; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: clamp(32px, 3.4vw, 44px); line-height: 1.08">Menos tempo reconstruindo histórico. Mais tempo de consulta.</h2>' +
      '<p style="margin: 0; font-size: 17px; line-height: 1.55; color: #52636B">Agenda do dia, pacientes com exames em andamento e um painel financeiro enxuto. O paciente compartilha, você lê com origem e data de cada informação.</p>' +
      '<a href="#cadastro" data-act="landingPapel" data-arg="pro" style="align-self: flex-start; color: #0E4D5A; font-weight: 600; text-decoration: none; border-bottom: 2px solid #0E4D5A; padding-bottom: 2px">Criar conta profissional</a>' +
    '</div>' +
  '</div>' +

  '<div style="border-top: 1px solid #D7DFDE; border-bottom: 1px solid #D7DFDE">' +
    '<div style="max-width: 1240px; margin: 0 auto; padding: 36px var(--lp-x); display: flex; flex-wrap: wrap; gap: 32px; align-items: center; justify-content: space-between">' +
      '<span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; color: #52636B">PARCEIROS</span>' +
      '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 20px; flex: 1 1 min(640px, 100%)">' + parceiro + parceiro + parceiro + parceiro + parceiro + '</div>' +
    '</div>' +
  '</div>' +

  '<div id="cadastro" style="max-width: 1240px; margin: 0 auto; padding: var(--lp-y) var(--lp-x); display: flex; flex-wrap: wrap; gap: 56px">' +
    '<div style="flex: 1 1 min(420px, 100%); min-width: 0; display: flex; flex-direction: column; gap: 18px">' +
      '<span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; color: #52636B">04 · COMECE AGORA</span>' +
      '<h2 style="margin: 0; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: clamp(36px, 4vw, 56px); line-height: 1.02">Abra o seu caderno. Leva um minuto.</h2>' +
      '<p style="margin: 0; font-size: 17px; line-height: 1.55; color: #52636B; max-width: 440px">Seus dados são seus. Nada é compartilhado sem a sua escolha, e você pode revogar qualquer acesso.</p>' +
    '</div>' +
    '<form aria-label="Criar conta" style="flex: 1 1 min(420px, 100%); background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 24px; padding: var(--lp-form); display: flex; flex-direction: column; gap: 18px">' +
      '<div style="display: flex; gap: 8px; background: #F6F7F4; border-radius: 999px; padding: 4px" role="group" aria-label="Tipo de conta">' +
        papelBtn('paciente', 'Sou paciente') + papelBtn('pro', 'Sou profissional') +
      '</div>' +
      '<label style="display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 500">Nome<input type="text" data-campo="nome" autocomplete="name" placeholder="' + (pro ? 'Dra. Helena Prado' : 'Seu nome') + '" aria-describedby="cad-nome-erro" style="' + campo + '"></label>' +
      '<span id="cad-nome-erro" role="alert" data-erro="nome" style="font-size: 13px; color: #BE3329; font-weight: 500; margin-top: -10px" hidden></span>' +
      '<label style="display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 500">E-mail<input type="email" autocomplete="email" placeholder="voce@email.com" style="' + campo + '"></label>' +
      '<label style="display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 500">Senha<input type="password" autocomplete="new-password" aria-describedby="senha-dica" style="' + campo + '"><span id="senha-dica" style="font-size: 13px; font-weight: 400; color: #52636B">Mínimo de 8 caracteres.</span></label>' +
      '<button type="button" class="btn-primario" data-act="criarConta" data-arg="' + (pro ? 'pro' : 'paciente') + '">Criar minha conta</button>' +
      '<span style="font-size: 13px; line-height: 1.5; color: #52636B; border-top: 1px solid #D7DFDE; padding-top: 14px">Ao criar a conta, você aceita os <a href="#termos">Termos de uso</a> e a <a href="#privacidade">Política de privacidade</a>.</span>' +
    '</form>' +
  '</div>' +

  '<footer style="background: #13232A; color: #C9D8DA">' +
    '<div style="max-width: 1240px; margin: 0 auto; padding: 40px var(--lp-x) 96px; display: flex; flex-wrap: wrap; gap: 24px; justify-content: space-between; align-items: center; font-size: 13px; line-height: 1.5">' +
      logo({ tema: 'escuro', simbolo: 32, nome: 22, rotulo: 'Open Health' }) +
      '<span style="max-width: 620px">Open Health é um registro pessoal de saúde. Não é prontuário oficial, não faz diagnóstico e não substitui orientação profissional. Em emergência, ligue 192.</span>' +
    '</div>' +
  '</footer>' +
'</div>';
  };
  ACOES.menuLanding = function () {
    mudarUI('/', function (u) { u.menu = !u.menu; });
    var b = viewEl.querySelector('[data-act="menuLanding"]'); if (b) b.focus();
  };
  ACOES.papelLanding = function (arg) { mudarUI('/', function (u) { u.papel = arg; }); };
  ACOES.landingPapel = function (arg) {
    var u = ui('/', { papel: 'paciente' }); u.papel = arg; u.menu = false;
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
      '<a href="#/" style="display: flex; align-items: center; text-decoration: none">' + logo({ tema: 'escuro', simbolo: 32, nome: 22, rotulo: 'Voltar para a página inicial' }) + '</a>' +
    '</div>' +
    '<h1 style="margin: 0; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 38px; line-height: 1.05">' + (login ? 'Que bom te ver de volta.' : 'Abra o seu caderno de saúde.') + '</h1>' +
  '</div>' +
  '<form aria-label="' + (login ? 'Entrar' : 'Criar conta') + '" style="padding: 24px; display: flex; flex-direction: column; gap: 16px; flex-grow: 1">' +
    '<div style="display: flex; border-bottom: 1px solid #D7DFDE" role="group" aria-label="Criar conta ou entrar">' + aba('signup', 'Criar conta') + aba('login', 'Entrar') + '</div>' +
    pilulas([
      { rotulo: 'Sou paciente', act: 'papelEntrar', arg: 'paciente', on: !pro },
      { rotulo: 'Sou profissional', act: 'papelEntrar', arg: 'pro', on: pro }
    ]) +
    se(!login, '<label style="display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 500">Nome<input type="text" data-campo="nome" autocomplete="name" placeholder="' + (pro ? 'Dra. Helena Prado' : 'Seu nome') + '" aria-describedby="ent-nome-erro" style="' + campo + '"></label>' +
      '<span id="ent-nome-erro" role="alert" data-erro="nome" style="font-size: 13px; color: #BE3329; font-weight: 500; margin-top: -8px" hidden></span>') +
    '<label style="display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 500">E-mail<input type="email" autocomplete="email" ' + (login ? 'value="' + (pro ? 'helena.prado@email.com' : 'marina.duarte@email.com') + '"' : 'placeholder="voce@email.com"') + ' style="' + campo + '"></label>' +
    '<label style="display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 500">Senha<input type="password" autocomplete="' + (login ? 'current-password' : 'new-password') + '"' + (login ? ' value="caderno2026"' : '') + ' style="' + campo + '"></label>' +
    (login
      ? '<a href="' + (pro ? '#/pro' : '#/painel') + '" class="btn-primario" style="margin-top: 6px"' + (pro ? '' : ' data-act="explorarMarina"') + '>Entrar</a>'
      : '<button type="button" class="btn-primario" style="margin-top: 6px" data-act="criarConta" data-arg="' + (pro ? 'pro' : 'paciente') + '">Criar minha conta</button>') +
    '<a href="#/painel" data-act="explorarMarina" style="text-align: center; color: #0E4D5A; font-weight: 500; font-size: 14px; text-decoration: none; padding: 6px">Explorar com a conta da Marina</a>' +
    '<span style="margin-top: auto; font-size: 12px; line-height: 1.5; color: #52636B; border-top: 1px solid #D7DFDE; padding-top: 14px">Seus dados são seus: nada é compartilhado sem a sua escolha, e você pode revogar qualquer acesso.</span>' +
  '</form>' +
'</div>';
  };
  /* Cadastro: usa o nome digitado e começa uma conta vazia, nos primeiros passos (R1.9) */
  ACOES.criarConta = function (arg, el) {
    var form = el.closest('form') || viewEl;
    var campo = form.querySelector('[data-campo="nome"]');
    var nome = campo ? campo.value.trim().replace(/\s+/g, ' ').slice(0, 60) : '';
    if (arg === 'pro') { ir('#/pro'); return; }
    var erro = form.querySelector('[data-erro="nome"]');
    if (!nome) {
      if (erro) { erro.textContent = 'Digite seu nome para criar a conta.'; erro.hidden = false; }
      if (campo) { campo.setAttribute('aria-invalid', 'true'); campo.focus(); }
      return;
    }
    S = estadoInicial('vazio');
    S.conta = { nome: nome };
    persistir();
    UI = {};
    toast('Conta criada');
    ir('#/primeiros-passos');
  };
  ACOES.explorarMarina = function () {
    if (S.seed !== 'cheio' || S.conta) { S = estadoInicial('cheio'); persistir(); UI = {}; }
    ir('#/painel');
  };
  ACOES.modoEntrar = function (arg) { mudarUI('/entrar', function (u) { u.modo = arg; }); };
  ACOES.papelEntrar = function (arg) { mudarUI('/entrar', function (u) { u.papel = arg; }); };

  /* ---------------- Painel: topo, seletor de perfil e dependente ---------- */
  function nomeConta() { return (S.conta && S.conta.nome) || D.paciente.nome; }
  function primeiroNome() { return (S.conta && S.conta.nome) ? S.conta.nome.split(/\s+/)[0] : D.paciente.primeiroNome; }
  function iniciaisConta() {
    if (!(S.conta && S.conta.nome)) return D.paciente.iniciais;
    var p = S.conta.nome.trim().split(/\s+/);
    return ((p[0] || '').charAt(0) + (p.length > 1 ? p[p.length - 1].charAt(0) : '')).toUpperCase();
  }
  function passosFeitos() { return ['carteira', 'documento', 'checkup'].filter(function (k) { return S.passos[k]; }).length; }
  /** Depois de concluir um passo: volta aos primeiros passos enquanto houver passo pendente */
  function concluirPasso(k, msg) {
    var antes = passosFeitos();
    mudar(function (s) { s.passos[k] = true; });
    toast(msg + (passosFeitos() > antes ? ' · passo ' + passosFeitos() + ' de 3' : ''));
    ir('#/primeiros-passos');
  }

  /** Linha do topo do painel: logo (leva ao site), notificações e perfil */
  function topoPainel(vazio) {
    return '<div style="display: flex; justify-content: space-between; align-items: center">' +
      '<a href="#/" aria-label="Ir para o site Open Health" style="display: flex; align-items: center; min-height: 44px; text-decoration: none">' + logo({ tema: 'claro', simbolo: 36, nome: 26 }) + '</a>' +
      '<div style="display: flex; align-items: center; gap: 10px">' +
        '<button type="button" data-act="notificacoes" aria-label="Notificações' + (vazio ? '' : ' · 1 nova') + '" style="width: 44px; height: 44px; border-radius: 999px; border: 1px solid #D7DFDE; background: #FFFFFF; display: flex; align-items: center; justify-content: center; position: relative">' + ICO.sino +
          se(!vazio, '<span style="position: absolute; top: 9px; right: 10px; width: 8px; height: 8px; border-radius: 999px; background: #F26A4B"></span>') +
        '</button>' +
        '<a href="#/perfil" aria-label="Perfil" style="width: 44px; height: 44px; border-radius: 999px; background: #0E4D5A; color: #FFFFFF; text-decoration: none; display: flex; align-items: center; justify-content: center; font-weight: 600; font-size: 15px">' + esc(iniciaisConta()) + '</a>' +
      '</div>' +
    '</div>';
  }

  /** Seletor de perfil: a conta da Marina e o dependente Theo */
  function seletorPerfil() {
    function opcao(id, ini, nome, cor) {
      var on = (S.perfil || 'marina') === id;
      return '<button type="button" data-act="trocarPerfil" data-arg="' + id + '" aria-pressed="' + on + '" class="perfil-op">' +
        '<span aria-hidden="true" class="perfil-av" style="background: ' + (on ? '#FFFFFF' : cor) + '; color: ' + (on ? '#0E4D5A' : '#FFFFFF') + '">' + ini + '</span>' + nome + '</button>';
    }
    return '<div class="perfis" role="group" aria-label="Perfil exibido no painel">' +
      opcao('marina', esc(iniciaisConta()), 'Marina', '#0E4D5A') +
      opcao('theo', D.theo.iniciais, 'Theo · ' + D.theo.idade, '#52636B') +
    '</div>';
  }
  ACOES.trocarPerfil = function (arg) {
    mudar(function (s) { s.perfil = arg === 'theo' ? 'theo' : 'marina'; }, true);
    toast(arg === 'theo' ? 'Mostrando o perfil do Theo' : 'Mostrando o seu perfil');
  };

  /* Percentil aproximado: interpola o escore z entre as curvas da OMS
     (P3 z=−1,881 · P15 −1,036 · P50 0 · P85 1,036 · P97 1,881) e converte. */
  var PCT = ['P3', 'P15', 'P50', 'P85', 'P97'];
  var ZS = [-1.881, -1.036, 0, 1.036, 1.881];
  function phi(z) {   // distribuição normal acumulada (aproximação de Abramowitz-Stegun)
    var t = 1 / (1 + 0.2316419 * Math.abs(z));
    var d = 0.3989423 * Math.exp(-z * z / 2);
    var p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
    return z > 0 ? 1 - p : p;
  }
  function percentil(curvas, mes, v) {
    var c = PCT.map(function (k) { return curvas[k][mes]; });
    var i = 0;
    while (i < 3 && v > c[i + 1]) i++;
    var z = ZS[i] + (v - c[i]) / (c[i + 1] - c[i]) * (ZS[i + 1] - ZS[i]);
    z = Math.max(-3, Math.min(3, z));
    var p = Math.round(phi(z) * 100);
    var naLinha = -1;
    c.forEach(function (cv, k) { if (Math.abs(v - cv) < 0.05) naLinha = k; });
    var faixa = naLinha >= 0 ? 'na linha do ' + PCT[naLinha]
      : v < c[0] ? 'abaixo do P3' : v > c[4] ? 'acima do P97' : 'entre ' + PCT[i] + ' e ' + PCT[i + 1];
    return { p: Math.max(1, Math.min(99, p)), faixa: faixa };
  }
  function num(v, casas) { return v.toFixed(casas).replace('.', ','); }

  /** Painel do dependente (Theo) */
  function painelTheo() {
    var t = D.theo;
    var ult = t.peso.length - 1;
    var pp = percentil(D.oms.peso, ult, t.peso[ult]);
    var pc = percentil(D.oms.comprimento, ult, t.comprimento[ult]);
    // mini curva: peso do Theo dentro da faixa P15–P85
    var W = 150, H = 54, xs = function (m) { return 4 + m * (W - 8) / 24; };
    var ys = function (v) { return H - 4 - (v - 2) * (H - 8) / 14; };
    var faixa = D.oms.peso.P15.map(function (v, m) { return xs(m) + ',' + ys(v); }).join(' ') + ' ' +
      D.oms.peso.P85.slice().reverse().map(function (v, i) { return xs(24 - i) + ',' + ys(v); }).join(' ');
    var linha = t.peso.map(function (v, m) { return xs(m) + ',' + ys(v); }).join(' ');
    var vac = function (v) {
      return '<div style="display: flex; gap: 12px; align-items: center; padding: 11px 0; border-bottom: 1px solid #D7DFDE">' +
        (v.aplicada
          ? '<span aria-hidden="true" style="flex-shrink: 0; width: 24px; height: 24px; border-radius: 999px; background: #E3F0E9; color: #1E7A4C; display: flex; align-items: center; justify-content: center; font-size: 13px; font-weight: 600">✓</span>'
          : '<span aria-hidden="true" style="flex-shrink: 0; width: 24px; height: 24px; border-radius: 999px; border: 1.5px dashed #8F5C00"></span>') +
        '<span style="flex-grow: 1; display: flex; flex-direction: column; gap: 1px"><span style="font-weight: 600; font-size: 15px">' + v.nome + '</span><span style="font-size: 13px; color: #52636B">' + v.dose + '</span></span>' +
        '<span style="font-size: 12px; text-align: right; ' + (v.aplicada ? 'color: #1E7A4C' : 'color: #8F5C00; font-weight: 600') + '">' + (v.aplicada ? 'Aplicada<br>' : 'Próxima<br>') + v.quando + '</span>' +
      '</div>';
    };
    return '' +
'<div class="screen">' +
  '<div style="padding: 22px 24px 0; display: flex; flex-direction: column; gap: 18px">' +
    topoPainel(false) + seletorPerfil() +
    '<div style="display: flex; flex-direction: column; gap: 4px">' +
      '<span class="lbl">DEPENDENTE · NASCEU EM ' + t.nascimento + '</span>' +
      '<h1 style="margin: 0; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 36px; line-height: 1.05">Theo, 2 anos hoje.</h1>' +
    '</div>' +
    '<div style="background: #0E4D5A; color: #FFFFFF; border-radius: 16px; padding: 16px; display: flex; gap: 14px; align-items: center">' +
      '<span style="flex-shrink: 0; width: 48px; height: 48px; border-radius: 12px; background: rgba(255,255,255,0.12); display: flex; flex-direction: column; align-items: center; justify-content: center"><span style="font-family: var(--f-titulo); font-weight: 600; font-size: 20px; line-height: 1">' + t.proxima.dia + '</span><span style="font-size: 11px; font-weight: 600; letter-spacing: 0.08em; color: #C9D8DA">' + t.proxima.mes + '</span></span>' +
      '<span style="display: flex; flex-direction: column; gap: 2px; flex-grow: 1">' +
        '<span style="font-size: 12px; font-weight: 600; letter-spacing: 0.08em; color: #C9D8DA">PRÓXIMA CONSULTA · ' + t.proxima.hora + '</span>' +
        '<span style="font-weight: 600; font-size: 15px">' + t.proxima.desc + '</span>' +
        '<span style="font-size: 13px; color: #C9D8DA">' + t.pediatra + ' · ' + t.clinica + '</span>' +
      '</span>' +
    '</div>' +
  '</div>' +

  '<div style="padding: 28px 24px 0; display: flex; flex-direction: column; gap: 14px">' +
    '<div class="sec"><span class="lbl">01 · ACOMPANHAMENTO</span></div>' +
    '<div style="background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 20px; padding: 20px; display: flex; flex-direction: column; gap: 14px; position: relative">' +
      '<div style="position: absolute; top: 0; right: 22px; width: 12px; height: 30px; background: #F26A4B" aria-hidden="true"></div>' +
      '<div style="display: flex; flex-direction: column; gap: 4px; padding-right: 28px">' +
        '<span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 26px; line-height: 1.1">' + t.acompanhamento + '</span>' +
        '<span style="font-size: 14px; color: #52636B">' + t.pediatra + ' (' + t.pediatraTipo + ')</span>' +
      '</div>' +
      '<div style="display: flex; flex-direction: column; border-top: 1px solid #D7DFDE">' +
        cada(t.consultas, function (x) {
          return '<div style="display: flex; gap: 14px; padding: 11px 0; border-bottom: 1px solid #D7DFDE"><span style="width: 44px; flex-shrink: 0; font-size: 12px; color: #52636B; padding-top: 2px">' + x.data + '</span><span style="font-weight: 600; font-size: 14px">' + x.esp + '</span></div>';
        }) +
      '</div>' +
    '</div>' +
    '<a href="#/crescimento" style="display: flex; flex-direction: column; gap: 10px; background: #FFFFFF; border: 1px solid #13232A; border-radius: 20px; padding: 18px; text-decoration: none; color: #13232A">' +
      '<span style="display: flex; justify-content: space-between; align-items: baseline"><span style="font-weight: 600; font-size: 16px">Curva de crescimento</span><span style="font-size: 22px" aria-hidden="true">›</span></span>' +
      '<span style="display: flex; align-items: flex-end; gap: 14px">' +
        '<span style="display: flex; flex-direction: column; gap: 2px"><span style="font-family: var(--f-titulo); font-weight: 600; letter-spacing: -0.02em; font-size: 34px; line-height: 1; color: #0E4D5A">' + num(t.peso[ult], 1) + '<span style="font-size: 16px"> kg</span></span><span style="font-size: 12px; color: #52636B">' + pp.faixa + ' · ' + num(t.comprimento[ult], 1) + ' cm</span></span>' +
        '<svg width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true" style="margin-left: auto; flex-shrink: 0"><polygon points="' + faixa + '" fill="#0E4D5A" opacity="0.09"></polygon><polyline points="' + linha + '" fill="none" stroke="#0E4D5A" stroke-width="1.75"></polyline><circle cx="' + xs(ult) + '" cy="' + ys(t.peso[ult]) + '" r="4" fill="#F26A4B"></circle></svg>' +
      '</span>' +
      '<span style="font-size: 12px; color: #52636B">Peso e comprimento mês a mês, sobre as curvas da OMS</span>' +
      '<span class="sr-only">Peso atual ' + num(t.peso[ult], 1) + ' quilos, ' + pp.faixa + '; comprimento ' + num(t.comprimento[ult], 1) + ' centímetros, ' + pc.faixa + '.</span>' +
    '</a>' +
  '</div>' +

  '<div style="padding: 32px 24px 24px; display: flex; flex-direction: column">' +
    '<div class="sec" style="padding: 12px 0 4px; display: flex; justify-content: space-between; align-items: baseline"><span class="lbl">02 · VACINAS</span><span style="font-size: 12px; color: #52636B">caderneta</span></div>' +
    cada(t.vacinas, vac) +
    '<span style="font-size: 12px; line-height: 1.5; color: #52636B; margin-top: 12px">Registrado por você a partir da caderneta. Confirme datas e doses com a unidade de saúde ou com a pediatra.</span>' +
  '</div>' +
  tabbar('/painel') +
'</div>';
  }

  /* --------------------- 16 · Curva de crescimento (Theo) ---------------- */
  TELAS.crescimento = function () {
    var t = D.theo;
    var u = ui('/crescimento', { medida: 'peso', mes: 24 });
    var peso = u.medida === 'peso';
    var serie = peso ? t.peso : t.comprimento;
    var curvas = peso ? D.oms.peso : D.oms.comprimento;
    var un = peso ? 'kg' : 'cm';
    var lo = peso ? 2 : 44, hi = peso ? 16 : 96, passo = peso ? 2 : 10;
    var W = 342, H = 280, L = 30, Rm = 36, T = 26, B = 30;
    var x = function (m) { return L + m * (W - L - Rm) / 24; };
    var y = function (v) { return T + (hi - v) * (H - T - B) / (hi - lo); };
    var pts = function (arr) { return arr.map(function (v, m) { return x(m).toFixed(1) + ',' + y(v).toFixed(1); }).join(' '); };
    var faixa = function (a, b) { return '<polygon points="' + pts(curvas[a]) + ' ' + curvas[b].map(function (v, m) { return x(m).toFixed(1) + ',' + y(v).toFixed(1); }).reverse().join(' ') + '" fill="#0E4D5A" opacity="' + (a === 'P15' ? 0.12 : 0.05) + '"></polygon>'; };
    var mes = Math.max(0, Math.min(24, Number(u.mes)));
    var val = serie[mes];
    var pc = percentil(curvas, mes, val);

    var svg = '<svg width="100%" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-labelledby="cresc-titulo cresc-desc" style="display: block; touch-action: manipulation">' +
      '<title id="cresc-titulo">' + (peso ? 'Peso' : 'Comprimento') + ' do Theo por idade, de 0 a 24 meses, sobre as curvas da OMS</title>' +
      '<desc id="cresc-desc">Ao nascer ' + num(serie[0], 1) + ' ' + un + '; aos 24 meses ' + num(serie[24], 1) + ' ' + un + ', ' + percentil(curvas, 24, serie[24]).faixa + '. Os valores mês a mês estão na tabela abaixo do gráfico.</desc>';
    // grade horizontal e eixo
    for (var g = lo; g <= hi; g += passo) {
      svg += '<line x1="' + L + '" x2="' + (W - Rm) + '" y1="' + y(g) + '" y2="' + y(g) + '" stroke="#D7DFDE" stroke-width="1"' + (g === lo ? '' : ' stroke-dasharray="2 3"') + '></line>' +
        '<text x="' + (L - 6) + '" y="' + (y(g) + 4) + '" text-anchor="end" font-size="10" fill="#52636B">' + g + '</text>';
    }
    [0, 6, 12, 18, 24].forEach(function (m) {
      svg += '<text x="' + x(m) + '" y="' + (H - 12) + '" text-anchor="middle" font-size="10" fill="#52636B">' + m + 'm</text>';
    });
    // eventos (faixas verticais)
    t.eventos.forEach(function (ev, i) {
      var x0 = x(ev.de) - 5, x1 = x(ev.ate) + 5;
      svg += '<rect x="' + x0 + '" y="' + (T - 18) + '" width="' + (x1 - x0) + '" height="' + (H - T - B + 18) + '" fill="#8F5C00" opacity="0.07"></rect>' +
        '<text x="' + (i === 0 ? x1 : x0) + '" y="' + (T - 8 + i * 0) + '" text-anchor="' + (i === 0 ? 'end' : 'start') + '" font-size="9" font-weight="600" fill="#8F5C00">' + ev.curto + '</text>';
    });
    // faixas e linhas dos percentis
    svg += faixa('P3', 'P97') + faixa('P15', 'P85');
    PCT.forEach(function (k) {
      var ultimo = curvas[k][24];
      svg += '<polyline points="' + pts(curvas[k]) + '" fill="none" stroke="' + (k === 'P50' ? '#52636B' : '#7D8E92') + '" stroke-width="' + (k === 'P50' ? 1.25 : 0.75) + '"' + (k === 'P50' ? '' : ' stroke-dasharray="3 3"') + '></polyline>' +
        '<text x="' + (W - Rm + 10) + '" y="' + (y(ultimo) + 3) + '" font-size="9" font-weight="600" fill="#52636B">' + k + '</text>';
    });
    // série do Theo
    svg += '<polyline points="' + pts(serie) + '" fill="none" stroke="#0E4D5A" stroke-width="2" stroke-linejoin="round"></polyline>';
    serie.forEach(function (v, m) {
      var sel = m === mes;
      svg += '<circle cx="' + x(m) + '" cy="' + y(v) + '" r="' + (sel ? 5.5 : 2.6) + '" fill="' + (sel ? '#F26A4B' : '#0E4D5A') + '" stroke="#FFFFFF" stroke-width="' + (sel ? 2 : 1) + '"></circle>';
    });
    if (mes >= 0) svg += '<line x1="' + x(mes) + '" x2="' + x(mes) + '" y1="' + T + '" y2="' + (H - B) + '" stroke="#F26A4B" stroke-width="1" opacity="0.6"></line>';
    // alvos de toque: uma coluna por mês, maiores que o ponto
    serie.forEach(function (v, m) {
      var w = (W - L - Rm) / 24;
      svg += '<rect data-act="pontoCresc" data-arg="' + m + '" x="' + (x(m) - w / 2) + '" y="' + T + '" width="' + w + '" height="' + (H - T - B) + '" fill="transparent" style="cursor: pointer"><title>' + m + ' meses</title></rect>';
    });
    svg += '</svg>';

    var tabela = '<details style="border-top: 1px solid #D7DFDE; padding-top: 12px"><summary style="cursor: pointer; font-size: 14px; font-weight: 600; color: #0E4D5A; min-height: 32px">Ver em tabela</summary>' +
      '<table style="width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 8px"><thead><tr><th scope="col" style="text-align: left; padding: 6px 0; color: #52636B; font-weight: 600">Idade</th><th scope="col" style="text-align: right; padding: 6px 0; color: #52636B; font-weight: 600">' + (peso ? 'Peso (kg)' : 'Comprimento (cm)') + '</th><th scope="col" style="text-align: right; padding: 6px 0; color: #52636B; font-weight: 600">Percentil aprox.</th></tr></thead><tbody>' +
      cada(serie, function (v, m) { return '<tr style="border-top: 1px solid #EEF2F1"><td style="padding: 5px 0">' + m + ' m</td><td style="text-align: right">' + num(v, 1) + '</td><td style="text-align: right">P' + percentil(curvas, m, v).p + '</td></tr>'; }) +
      '</tbody></table></details>';

    return '' +
'<div class="screen">' +
  topoVoltar('#/painel') +
  '<div style="padding: 4px 24px 0; display: flex; flex-direction: column; gap: 4px">' +
    '<span class="lbl">THEO · 2 ANOS · PUERICULTURA</span>' +
    '<h1 style="margin: 0; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 34px; line-height: 1.05">Curva de crescimento</h1>' +
  '</div>' +
  '<div style="padding: 18px 24px 0">' +
    pilulas([
      { rotulo: 'Peso', act: 'medidaCresc', arg: 'peso', on: peso },
      { rotulo: 'Comprimento', act: 'medidaCresc', arg: 'comprimento', on: !peso }
    ]) +
  '</div>' +
  '<div style="padding: 18px 24px 0; display: flex; gap: 18px; align-items: flex-end" aria-live="polite">' +
    '<span style="display: flex; flex-direction: column"><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 56px; line-height: 0.95; color: #0E4D5A">' + num(val, 1) + '<span style="font-size: 20px"> ' + un + '</span></span><span style="font-size: 12px; color: #52636B; margin-top: 4px">aos ' + mes + (mes === 1 ? ' mês' : ' meses') + '</span></span>' +
    '<span style="display: flex; flex-direction: column; gap: 2px; padding-bottom: 4px; border-left: 1px solid #D7DFDE; padding-left: 16px"><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 24px; line-height: 1">≈ P' + pc.p + '</span><span style="font-size: 12px; color: #52636B">' + pc.faixa + '</span></span>' +
  '</div>' +
  '<div style="padding: 16px 16px 0">' +
    '<div style="background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 20px; padding: 12px 8px 12px; display: flex; flex-direction: column; gap: 10px">' +
      svg +
      '<label style="display: flex; flex-direction: column; gap: 4px; padding: 0 8px; font-size: 13px; color: #52636B">Escolha o mês<input type="range" min="0" max="24" step="1" value="' + mes + '" data-change="mesCresc" data-foco="mes" aria-valuetext="' + mes + ' meses: ' + num(val, 1) + ' ' + un + ', percentil aproximado ' + pc.p + '" style="width: 100%; accent-color: #0E4D5A"></label>' +
      '<div style="padding: 0 8px">' + tabela + '</div>' +
    '</div>' +
  '</div>' +
  '<div style="padding: 22px 24px 0; display: flex; flex-direction: column">' +
    '<div class="sec" style="padding: 12px 0 4px"><span class="lbl">EVENTOS NA CURVA</span></div>' +
    cada(t.eventos, function (ev) {
      return '<button type="button" data-act="pontoCresc" data-arg="' + ev.de + '" style="text-align: left; display: flex; gap: 12px; align-items: center; padding: 12px 0; border: none; border-bottom: 1px solid #D7DFDE; background: none; font-family: inherit; font-size: 14px; color: #13232A"><span aria-hidden="true" style="width: 10px; height: 10px; flex-shrink: 0; background: #8F5C00; opacity: 0.5"></span><span style="flex-grow: 1">' + ev.texto + '</span><span style="font-size: 13px; color: #0E4D5A; font-weight: 600">Ver</span></button>';
    }) +
  '</div>' +
  '<div style="margin-top: auto; padding: 20px 24px 24px; display: flex; flex-direction: column; gap: 8px">' +
    '<span style="font-size: 12px; color: #52636B">Curvas: Padrão de Crescimento Infantil da OMS (meninos, 0 a 24 meses). Medidas registradas nas consultas de puericultura.</span>' +
    '<div style="border-top: 1px solid #D7DFDE; padding-top: 12px; font-size: 13px; line-height: 1.5; color: #13232A; font-weight: 500">O app mostra a posição na curva; quem avalia é o pediatra.</div>' +
  '</div>' +
  tabbar('/painel') +
'</div>';
  };
  ACOES.medidaCresc = function (arg) { mudarUI('/crescimento', function (u) { u.medida = arg; }); };
  ACOES.pontoCresc = function (arg) { mudarUI('/crescimento', function (u) { u.mes = Number(arg); }); };
  ACOES.mesCresc = function (v) { mudarUI('/crescimento', function (u) { u.mes = Number(v); }); };

  /* ---------------------------- 03 · Painel ------------------------------ */
  TELAS.painel = function () {
    var u = ui('/painel', { aba: 'consultas' });
    var vazio = S.seed === 'vazio';
    var c = consultaAtual();

    if (!vazio && S.perfil === 'theo') return painelTheo();

    var cabecalho = '' +
  '<div style="padding: 22px 24px 0; display: flex; flex-direction: column; gap: 18px">' +
    topoPainel(vazio) +
    se(!vazio, seletorPerfil()) +
    '<div style="display: flex; flex-direction: column; gap: 4px">' +
      '<span class="lbl">' + D.hoje.curto + '</span>' +
      '<h1 style="margin: 0; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 36px; line-height: 1.05">Olá, ' + esc(primeiroNome()) + '.</h1>' +
    '</div>' +
    se(!vazio,
    '<a href="#/consulta" style="background: #0E4D5A; color: #FFFFFF; border-radius: 16px; padding: 16px; display: flex; gap: 14px; align-items: center; text-decoration: none">' +
      '<span style="flex-shrink: 0; width: 44px; height: 44px; border-radius: 12px; background: rgba(255,255,255,0.12); display: flex; flex-direction: column; align-items: center; justify-content: center"><span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 11px; letter-spacing: 0.08em; color: #C9D8DA">HOJE</span><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 18px; line-height: 1">16h</span></span>' +
      '<span style="display: flex; flex-direction: column; gap: 2px; flex-grow: 1">' +
        '<span style="font-weight: 600; font-size: 15px">Retorno · Endocrinologia</span>' +
        '<span style="font-size: 13px; color: #C9D8DA">Dra. Helena Prado · Clínica Aurora</span>' +
      '</span>' +
      '<span aria-hidden="true" style="font-size: 22px; padding: 6px">›</span><span class="sr-only">Ver consulta</span>' +
    '</a>') +
  '</div>';

    /* Primeiro uso: estado vazio, com a consulta salva aparecendo se a Marina já fez a jornada */
    if (vazio) {
      return '<div class="screen">' + cabecalho +
        '<div style="padding: 28px 24px 0; display: flex; flex-direction: column; gap: 14px">' +
          (passosFeitos() < 3 ? cardPassos() : '') +
          '<div class="sec"><span class="lbl">01 · TRATAMENTO ATUAL</span></div>' +
          (c.salva
            ? '<p style="margin: 0; font-size: 14px; line-height: 1.5; color: #52636B">Sua primeira consulta já está registrada. O tratamento aparece aqui conforme você reúne consultas, receitas e exames.</p>'
            : blocoVazio()) +
        '</div>' +
        se(c.salva,
        '<div style="padding: 32px 24px 0; display: flex; flex-direction: column; gap: 14px">' +
          '<div class="sec"><span class="lbl">02 · SEU HISTÓRICO</span></div>' +
          '<div style="display: flex; flex-direction: column">' +
            '<a href="#/consulta" style="display: flex; gap: 14px; padding: 14px 0; border-bottom: 1px solid #D7DFDE; text-decoration: none; color: #13232A">' +
              '<span style="width: 52px; flex-shrink: 0; font-family: var(--f-ui); font-size: 12px; color: #52636B; padding-top: 2px">' + c.dataCurta.slice(0, 5) + '</span>' +
              '<span style="display: flex; flex-direction: column; gap: 2px"><span style="font-weight: 600; font-size: 15px">Endocrinologia</span><span style="font-size: 13px; color: #52636B">Dra. Helena Prado · Clínica Aurora</span></span>' +
            '</a>' +
          '</div>' +
          '<a href="#/consulta/nova" class="btn-primario" data-act="novaConsulta" data-arg="foto" style="font-size: 15px; padding: 14px">+ Nova consulta</a>' +
        '</div>') +
        tabbar('/painel') + '</div>';
    }

    var abaC = u.aba === 'consultas';
    return '<div class="screen">' + cabecalho +

  '<div style="padding: 28px 24px 0; display: flex; flex-direction: column; gap: 14px">' +
    '<div class="sec" style="display: flex; justify-content: space-between; align-items: baseline">' +
      '<span class="lbl">01 · TRATAMENTO ATUAL</span>' +
      '<a href="#/historico" style="font-size: 13px; font-weight: 500; text-decoration: none">Ver tudo</a>' +
    '</div>' +
    '<div style="background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 20px; padding: 20px; display: flex; flex-direction: column; gap: 18px; position: relative">' +
      '<div style="position: absolute; top: 0; right: 22px; width: 12px; height: 30px; background: #F26A4B" aria-hidden="true"></div>' +
      '<div style="display: flex; flex-direction: column; gap: 4px; padding-right: 28px">' +
        '<span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 26px; line-height: 1.1">Hipotireoidismo</span>' +
        '<span style="font-size: 14px; color: #52636B">Endocrinologia · desde mar/2026</span>' +
      '</div>' +
      '<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border-top: 1px solid #D7DFDE; border-bottom: 1px solid #D7DFDE">' +
        '<div style="padding: 12px 0; display: flex; flex-direction: column; gap: 2px"><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 26px; line-height: 1">5</span><span style="font-size: 12px; color: #52636B">consultas</span></div>' +
        '<div style="padding: 12px 0 12px 12px; border-left: 1px solid #D7DFDE; display: flex; flex-direction: column; gap: 2px"><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 26px; line-height: 1">12/11</span><span style="font-size: 12px; color: #52636B">última visita</span></div>' +
        '<div style="padding: 12px 0 12px 12px; border-left: 1px solid #D7DFDE; display: flex; flex-direction: column; gap: 2px"><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 26px; line-height: 1">4</span><span style="font-size: 12px; color: #52636B">exames</span></div>' +
      '</div>' +
      '<a href="#/exame" style="display: flex; flex-direction: column; gap: 6px; text-decoration: none; color: #13232A">' +
        '<span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; color: #52636B">EVOLUÇÃO · TSH</span>' +
        '<span style="display: flex; align-items: flex-end; gap: 14px">' +
          '<span style="display: flex; flex-direction: column"><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 44px; line-height: 1; color: #0E4D5A">2,8</span><span style="font-family: var(--f-ui); font-size: 11px; color: #52636B">mUI/L · 12/11</span></span>' +
          '<svg width="170" height="56" viewBox="0 0 170 56" aria-hidden="true"><rect x="0" y="26" width="170" height="24" fill="#0E4D5A" opacity="0.07"></rect><polyline points="6,6 58,20 112,30 162,36" fill="none" stroke="#0E4D5A" stroke-width="1.5"></polyline><circle cx="6" cy="6" r="2.5" fill="#0E4D5A"></circle><circle cx="58" cy="20" r="2.5" fill="#0E4D5A"></circle><circle cx="112" cy="30" r="2.5" fill="#0E4D5A"></circle><circle cx="162" cy="36" r="4.5" fill="#F26A4B"></circle></svg>' +
        '</span>' +
        '<span style="font-size: 12px; color: #52636B">4 medições desde março · faixa do laudo sombreada</span>' +
      '</a>' +
      '<div style="display: flex; flex-direction: column; gap: 8px; border-top: 1px solid #D7DFDE; padding-top: 14px">' +
        '<span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; color: #52636B">MEDICAÇÃO</span>' +
        '<span style="font-size: 15px; font-weight: 500">Levotiroxina 75 mcg</span>' +
        '<span style="font-size: 13px; color: #52636B">1x ao dia, em jejum · conforme receita de 12/11</span>' +
      '</div>' +
      '<div style="display: flex; flex-wrap: wrap; gap: 8px">' +
        '<span style="font-size: 13px; border: 1px solid #D7DFDE; border-radius: 999px; padding: 6px 12px">TSH</span>' +
        '<span style="font-size: 13px; border: 1px solid #D7DFDE; border-radius: 999px; padding: 6px 12px">T4 livre</span>' +
        '<span style="font-size: 13px; border: 1px solid #D7DFDE; border-radius: 999px; padding: 6px 12px">Ultrassom de tireoide</span>' +
      '</div>' +
    '</div>' +
    '<a href="#/acompanhante" style="display: flex; gap: 14px; align-items: center; text-decoration: none; color: #13232A; border: 1px solid #13232A; border-radius: 16px; padding: 16px">' +
      '<span style="flex-shrink: 0; width: 40px; height: 40px; border-radius: 999px; background: #F26A4B; display: flex; align-items: center; justify-content: center">' + ICO.chat + '</span>' +
      '<span style="display: flex; flex-direction: column; gap: 2px; flex-grow: 1"><span style="font-weight: 600; font-size: 15px">Separei 4 perguntas para hoje</span><span style="font-size: 13px; color: #52636B">Seu acompanhante para o retorno das 16h</span></span>' +
      '<span style="font-size: 22px" aria-hidden="true">›</span>' +
    '</a>' +
  '</div>' +

  '<div style="padding: 32px 24px 0; display: flex; flex-direction: column; gap: 14px">' +
    '<div class="sec"><span class="lbl">02 · SEU HISTÓRICO</span></div>' +
    pilulas([
      { rotulo: 'Consultas', act: 'abaPainel', arg: 'consultas', on: abaC },
      { rotulo: 'Exames', act: 'abaPainel', arg: 'exames', on: !abaC }
    ]) +
    '<div class="revela" style="display: flex; flex-direction: column; gap: 14px">' +
    (abaC
      ? '<div style="display: flex; flex-direction: column">' + cada(D.painelConsultas, function (x) {
          return '<a href="#/consulta" style="display: flex; gap: 14px; padding: 14px 0; border-bottom: 1px solid #D7DFDE; text-decoration: none; color: #13232A">' +
            '<span style="width: 52px; flex-shrink: 0; font-family: var(--f-ui); font-size: 12px; color: #52636B; padding-top: 2px">' + x.data + '</span>' +
            '<span style="display: flex; flex-direction: column; gap: 2px"><span style="font-weight: 600; font-size: 15px">' + x.esp + '</span><span style="font-size: 13px; color: #52636B">' + x.prof + '</span></span></a>';
        }) + '</div>' +
        '<a href="#/consulta/nova" class="btn-primario" data-act="novaConsulta" data-arg="foto" style="font-size: 15px; padding: 14px">+ Nova consulta</a>'
      : '<div style="display: flex; flex-direction: column">' + cada(D.painelExames, function (x) {
          return '<a href="#/exame" style="display: flex; gap: 14px; padding: 14px 0; border-bottom: 1px solid #D7DFDE; text-decoration: none; color: #13232A; align-items: baseline">' +
            '<span style="width: 52px; flex-shrink: 0; font-family: var(--f-ui); font-size: 12px; color: #52636B">' + x.data + '</span>' +
            '<span style="flex-grow: 1; font-weight: 600; font-size: 15px">' + x.nome + '</span>' +
            '<span style="font-family: var(--f-ui); font-size: 13px; color: #0E4D5A">' + x.valor + '</span></a>';
        }) + '</div>' +
        '<a href="#/historico" data-act="historicoExames" class="btn-contorno">Ver evolução dos exames</a>') +
    '</div>' +
  '</div>' +

  '<div style="padding: 32px 24px 24px; display: flex; flex-direction: column; gap: 4px">' +
    '<div class="sec" style="margin-bottom: 6px"><span class="lbl">03 · PRÓXIMAS CONSULTAS</span></div>' +
    '<div style="display: flex; gap: 16px; padding: 12px 0; border-bottom: 1px solid #D7DFDE; align-items: center">' +
      '<span style="width: 52px; flex-shrink: 0; display: flex; flex-direction: column"><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 24px; line-height: 1">08</span><span style="font-family: var(--f-ui); font-size: 10px; color: #52636B">JAN · 9H</span></span>' +
      '<span style="display: flex; flex-direction: column; gap: 2px"><span style="font-weight: 600; font-size: 15px">Nutrição</span><span style="font-size: 13px; color: #52636B">Lucas Andrade · encaminhamento</span></span>' +
    '</div>' +
    '<div style="display: flex; gap: 16px; padding: 12px 0; border-bottom: 1px solid #D7DFDE; align-items: center">' +
      '<span style="width: 52px; flex-shrink: 0; display: flex; flex-direction: column"><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 24px; line-height: 1">22</span><span style="font-family: var(--f-ui); font-size: 10px; color: #52636B">JAN · 7H</span></span>' +
      '<span style="display: flex; flex-direction: column; gap: 2px"><span style="font-weight: 600; font-size: 15px">Coleta · TSH e T4 livre</span><span style="font-size: 13px; color: #52636B">Laboratório Horizonte · pedido de 12/11</span></span>' +
    '</div>' +
  '</div>' +
  tabbar('/painel') +
'</div>';
  };
  ACOES.abaPainel = function (arg) { mudarUI('/painel', function (u) { u.aba = arg; }); };
  ACOES.notificacoes = function () {
    toast(S.seed === 'vazio' ? 'Nenhuma notificação por enquanto' : 'Hoje, 16h: retorno com a Dra. Helena Prado');
  };
  ACOES.historicoExames = function () { ui('/historico', { aba: 'consultas', vista: 'linha' }).aba = 'exames'; ir('#/historico'); };
  ACOES.novaConsulta = function (arg) {
    var u = ui('/consulta/nova', { modo: 'foto', consent: false });
    u.modo = arg || 'foto'; u.lendo = false; u.gravando = false; u.preCheckup = false; u.preNutri = false;
    ir('#/consulta/nova');
  };

  /* -------------------------- 04 · Nova consulta ------------------------- */
  TELAS.novaConsulta = function () {
    var u = ui('/consulta/nova', { modo: 'foto', consent: false });
    var modos = [
      { id: 'foto', tag: 'MAIS RÁPIDO', titulo: 'Foto da receita', sub: 'A gente lê e preenche' },
      { id: 'gravar', tag: 'NA CONSULTA', titulo: 'Gravar consulta', sub: 'Com consentimento' },
      { id: 'transcricao', tag: 'JÁ ACONTECEU', titulo: 'Enviar transcrição', sub: 'De uma consulta passada' },
      { id: 'manual', tag: 'DO SEU JEITO', titulo: 'Preencher à mão', sub: 'Ou pré-agendar' }
    ];
    var base = 'text-align: left; display: flex; flex-direction: column; gap: 6px; padding: 14px; border-radius: 16px; font-family: inherit; min-height: 112px; transition: background-color 180ms ease, color 180ms ease; ';
    var campo = 'font-family: inherit; font-size: 16px; padding: 12px; border: 1px solid #7D8E92; border-radius: 12px; background: #FFFFFF; color: #13232A';
    var rotulo = 'display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 500';
    var cab = function (t) { return '<div class="sec lbl">' + t + '</div>'; };
    var cantos = '' +
      '<span style="position: absolute; left: 24px; top: 24px; width: 28px; height: 28px; border-left: 2px solid #F26A4B; border-top: 2px solid #F26A4B"></span>' +
      '<span style="position: absolute; right: 24px; top: 24px; width: 28px; height: 28px; border-right: 2px solid #F26A4B; border-top: 2px solid #F26A4B"></span>' +
      '<span style="position: absolute; left: 24px; bottom: 24px; width: 28px; height: 28px; border-left: 2px solid #F26A4B; border-bottom: 2px solid #F26A4B"></span>' +
      '<span style="position: absolute; right: 24px; bottom: 24px; width: 28px; height: 28px; border-right: 2px solid #F26A4B; border-bottom: 2px solid #F26A4B"></span>';
    var linha = function (w, cor) { return '<span style="height: 5px; width: ' + w + '; background: ' + (cor || '#D7DFDE') + '"></span>'; };

    var painel = '';
    if (u.modo === 'foto') {
      painel = cab('FOTO DA RECEITA OU PRONTUÁRIO') +
        '<div style="background: #13232A; border-radius: 20px; height: 300px; position: relative; display: flex; align-items: center; justify-content: center" role="img" aria-label="Receita enquadrada pela câmera">' +
          '<div style="width: 190px; height: 240px; background: #FFFFFF; transform: rotate(-3deg); padding: 16px; display: flex; flex-direction: column; gap: 7px">' +
            '<span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 13px">Clínica Aurora</span>' +
            '<span style="height: 1px; background: #D7DFDE"></span>' + linha('80%') + linha('60%') +
            '<span style="font-family: var(--f-ui); font-size: 10px; color: #52636B; margin-top: 6px">USO CONTÍNUO</span>' + linha('90%', '#7D8E92') + linha('70%') +
            '<span style="font-family: var(--f-ui); font-size: 10px; color: #52636B; margin-top: 6px">SOLICITO</span>' + linha('75%', '#7D8E92') + linha('50%') +
            '<span style="margin-top: auto; font-family: var(--f-ui); font-size: 10px; color: #52636B">DRA. HELENA PRADO · CRM</span>' +
          '</div>' + cantos +
        '</div>' +
        '<span style="font-size: 13px; line-height: 1.5; color: #52636B">A gente lê a receita e sugere os dados. Você confere tudo antes de salvar.</span>' +
        (u.lendo
          ? '<button type="button" class="btn-primario" disabled aria-disabled="true" data-foco="ler"><span class="pulso">Lendo a receita…</span></button>'
          : '<button type="button" class="btn-primario" data-act="lerReceita" data-foco="ler">Ler receita</button>');
    } else if (u.modo === 'gravar') {
      var pode = !!u.consent;
      painel = cab('GRAVAR CONSULTA') +
        '<div style="background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 20px; padding: 20px; display: flex; flex-direction: column; gap: 16px">' +
          '<span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 22px; line-height: 1.15">Combine antes com o profissional.</span>' +
          '<span style="font-size: 14px; line-height: 1.5; color: #52636B">Gravar só com o consentimento de todos que estão na sala. O áudio vira texto e você escolhe o que entra na consulta.</span>' +
          '<label style="display: flex; gap: 12px; align-items: flex-start; font-size: 14px; line-height: 1.45"><input type="checkbox" data-change="consentimento"' + (pode ? ' checked' : '') + ' style="width: 22px; height: 22px; accent-color: #0E4D5A; margin: 0; flex-shrink: 0">O profissional concordou com a gravação.</label>' +
          (u.gravando
            ? '<div role="status" style="display: flex; align-items: center; gap: 10px; font-size: 14px; font-weight: 600"><span class="pulso" style="width: 14px; height: 14px; border-radius: 999px; background: #F26A4B"></span>Gravando</div>' +
              '<button type="button" data-act="lerReceita" data-arg="gravacao" data-foco="gravar" style="display: flex; align-items: center; justify-content: center; gap: 10px; border: none; border-radius: 999px; padding: 15px; font-family: inherit; font-size: 16px; font-weight: 600; background: #13232A; color: #FFFFFF"><span style="width: 12px; height: 12px; background: #FFFFFF"></span>Encerrar e revisar</button>'
            : '<button type="button" data-act="gravar" data-foco="gravar"' + (pode ? '' : ' disabled') + ' style="display: flex; align-items: center; justify-content: center; gap: 10px; border: none; border-radius: 999px; padding: 15px; font-family: inherit; font-size: 16px; font-weight: 600; ' + (pode ? 'background: #13232A; color: #FFFFFF' : 'background: #D7DFDE; color: #52636B; cursor: not-allowed') + '"><span style="width: 14px; height: 14px; border-radius: 999px; background: #F26A4B"></span>Começar a gravar</button>') +
          '<span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; color: #52636B">VOCÊ REVISA O TEXTO ANTES DE SALVAR</span>' +
        '</div>';
    } else if (u.modo === 'transcricao') {
      painel = cab('ENVIAR TRANSCRIÇÃO') +
        '<button type="button" data-act="escolherArquivo" style="border: 1.5px dashed #7D8E92; border-radius: 20px; padding: 32px 20px; display: flex; flex-direction: column; align-items: center; gap: 10px; text-align: center; background: #FFFFFF; font-family: inherit; color: #13232A">' + ICO.upload +
          '<span style="font-weight: 600; font-size: 15px">Escolher arquivo de texto</span>' +
          '<span style="font-size: 13px; color: #52636B">.txt, .docx ou .pdf de uma consulta que já aconteceu</span>' +
        '</button>' +
        '<button type="button" class="btn-contorno" data-act="lerReceita" data-arg="transcricao" style="padding: 14px">Usar a transcrição de 18/12</button>';
    } else {
      var limpo = u.preNutri || u.preCheckup || S.seed === 'vazio';
      painel = cab(u.preCheckup ? 'PRÉ-AGENDAR CHECK-UP' : 'DADOS DA CONSULTA') +
        '<label style="' + rotulo + '">Especialidade<select style="' + campo + '"><option' + se(u.preCheckup, ' selected') + '>Clínica geral</option><option' + se(!u.preCheckup && !u.preNutri, ' selected') + '>Endocrinologia</option><option>Cardiologia</option><option>Ortopedia</option><option' + se(u.preNutri, ' selected') + '>Nutrição esportiva</option><option>Nutrologia</option><option>Fisioterapia</option><option>Acupuntura</option></select></label>' +
        '<label style="' + rotulo + '">Tipo de profissional<select style="' + campo + '"><option>Médico(a)</option><option' + se(u.preNutri, ' selected') + '>Nutricionista</option><option>Fisioterapeuta</option><option>Fonoaudiólogo(a)</option></select></label>' +
        '<label style="' + rotulo + '">Nome do profissional<input type="text" value="' + (limpo ? '' : 'Dra. Helena Prado') + '" placeholder="Se já souber" style="' + campo + '"></label>' +
        '<label style="' + rotulo + '"><span>Registro profissional <span style="font-weight: 400; color: #52636B">opcional</span></span><input type="text" placeholder="Ex.: CRM 000000-SP" style="' + campo + '"></label>' +
        '<label style="' + rotulo + '">Clínica ou hospital<input type="text" value="' + (limpo ? '' : 'Clínica Aurora') + '" style="' + campo + '"></label>' +
        '<label style="' + rotulo + '">Endereço<input type="text" value="' + (limpo ? '' : 'Rua das Acácias, 120 · São Paulo') + '" style="' + campo + '"></label>' +
        '<label style="' + rotulo + '">Data e hora<input type="datetime-local" value="' + (u.preNutri ? '2027-01-08T09:00' : u.preCheckup ? '2027-01-20T08:30' : '2026-12-18T16:00') + '" style="' + campo + '"></label>' +
        '<label style="' + rotulo + '">Informações adicionais<textarea rows="3" placeholder="Motivo, sintomas, o que você quer perguntar…" style="' + campo + '; resize: vertical">' + (u.preNutri ? 'Encaminhamento da Dra. Helena Prado' : u.preCheckup ? 'Check-up anual: levar a lista de remédios e perguntar sobre exames de rotina.' : '') + '</textarea></label>' +
        (u.preCheckup
          ? '<button type="button" class="btn-primario" data-act="salvarManual" data-arg="checkup">Pré-agendar check-up</button><span style="font-size: 12px; line-height: 1.5; color: #52636B">Fica na sua agenda do Open Health. A marcação com a clínica é feita por você.</span>'
          : '<button type="button" class="btn-primario" data-act="salvarManual">Salvar consulta</button>');
    }

    return '' +
'<div class="screen">' +
  topoVoltar('#/painel') +
  '<div style="padding: 8px 24px 0; display: flex; flex-direction: column; gap: 6px">' +
    '<span class="lbl">NOVA CONSULTA</span>' +
    '<h1 style="margin: 0; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 34px; line-height: 1.05">Como você quer começar?</h1>' +
    '<p style="margin: 0; font-size: 15px; line-height: 1.5; color: #52636B">Vale para consulta que já aconteceu ou para pré-agendar a próxima.</p>' +
  '</div>' +
  '<div style="padding: 20px 24px 0; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px" role="group" aria-label="Modo de entrada">' +
    cada(modos, function (m) {
      var on = u.modo === m.id;
      return '<button type="button" data-act="modoNova" data-arg="' + m.id + '" aria-pressed="' + on + '" style="' + base + (on ? 'background: #0E4D5A; color: #FFFFFF; border: 1px solid #0E4D5A' : 'background: #FFFFFF; color: #13232A; border: 1px solid #D7DFDE') + '">' +
        '<span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; opacity: 0.8">' + m.tag + '</span>' +
        '<span style="font-weight: 600; font-size: 15px; line-height: 1.25">' + m.titulo + '</span>' +
        '<span style="font-size: 12px; line-height: 1.4; opacity: 0.85">' + m.sub + '</span></button>';
    }) +
  '</div>' +
  '<div class="revela" style="padding: 24px 24px 32px; display: flex; flex-direction: column; gap: 14px">' + painel + '</div>' +
'</div>';
  };
  ACOES.modoNova = function (arg) { mudarUI('/consulta/nova', function (u) { u.modo = arg; u.lendo = false; u.gravando = false; u.preNutri = false; u.preCheckup = false; }); };
  ACOES.preCheckup = function () {
    var u = ui('/consulta/nova', { modo: 'foto', consent: false });
    u.modo = 'manual'; u.preCheckup = true; u.preNutri = false; u.lendo = false; u.gravando = false;
    ir('#/consulta/nova');
  };
  ACOES.consentimento = function (marcado) { mudarUI('/consulta/nova', function (u) { u.consent = !!marcado; if (!marcado) u.gravando = false; }); };
  ACOES.gravar = function () { mudarUI('/consulta/nova', function (u) { u.gravando = true; }); toast('Gravação iniciada'); };
  ACOES.escolherArquivo = function () { toast('Em breve'); };
  ACOES.salvarManual = function (arg) {
    if (arg === 'checkup') { concluirPasso('checkup', 'Check-up pré-agendado'); return; }
    if (S.seed === 'vazio' && !S.passos.documento) { concluirPasso('documento', 'Salvo'); return; }
    toast('Salvo'); ir('#/consulta');
  };
  /* Leitura (foto, gravação ou transcrição) → sempre cai na mesma revisão */
  ACOES.lerReceita = function (arg) {
    S.revisao = { data: null, sel: { par: true, ex: true, enc: true, med: true }, salva: false };
    persistir();
    UI['/consulta/revisar'] = {};
    var u = ui('/consulta/nova', { modo: 'foto', consent: false });
    if (arg) { ir('#/consulta/revisar'); return; }
    u.lendo = true;
    render(false);
    setTimeout(function () {
      u.lendo = false;
      if (caminhoAtual() === '/consulta/nova') ir('#/consulta/revisar');
    }, reduzMovimento ? 50 : 900);
  };

  /* --------------------- 05 · Revisar dados extraídos -------------------- */
  TELAS.revisar = function () {
    var r = S.revisao;
    var chip = function (ok) { return 'flex-shrink: 0; font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; border-radius: 999px; padding: 4px 9px; ' + (ok ? 'background: #E3F0E9; color: #1E7A4C' : 'background: #EEF2F1; color: #52636B'); };
    var dataVal = r.data === 'fix' ? '18/12/2026 · 16h' : r.data === 'keep' ? '18/12/2025 · 16h' : null;
    var campos = D.camposLidos.map(function (c) { return { label: c.label, valor: c.valor, ok: false }; });
    if (dataVal) campos.unshift({ label: 'Data da consulta', valor: dataVal, ok: true });
    var box = function (on) { return 'flex-shrink: 0; width: 44px; height: 44px; border-radius: 12px; font-size: 18px; font-weight: 600; font-family: inherit; transition: background-color 180ms ease; ' + (on ? 'background: #0E4D5A; color: #FFFFFF; border: 1px solid #0E4D5A' : 'background: #FFFFFF; color: #52636B; border: 1px solid #7D8E92'); };

    return '' +
'<div class="screen">' +
  topoVoltar('#/consulta/nova') +
  '<div style="padding: 8px 24px 0; display: flex; flex-direction: column; gap: 6px">' +
    '<span class="lbl">PASSO 2 DE 2 · REVISÃO</span>' +
    '<h1 style="margin: 0; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 34px; line-height: 1.05">Confira o que a gente leu.</h1>' +
    '<p style="margin: 0; font-size: 15px; line-height: 1.5; color: #52636B">Tudo aqui é sugestão até você confirmar. Toque em qualquer campo para editar.</p>' +
  '</div>' +
  '<div style="padding: 18px 24px 0">' +
    '<div style="display: flex; gap: 12px; align-items: center; background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 14px; padding: 10px">' +
      '<div style="width: 44px; height: 56px; background: #F6F7F4; border: 1px solid #D7DFDE; transform: rotate(-3deg); flex-shrink: 0" aria-hidden="true"></div>' +
      '<span style="display: flex; flex-direction: column; gap: 2px; flex-grow: 1; min-width: 0"><span style="font-weight: 600; font-size: 14px">receita_clinica_aurora.jpg</span><span style="font-size: 12px; color: #52636B">Documento de origem · fica anexado</span></span>' +
      '<a href="#origem" data-toast="Em breve" style="font-size: 13px; font-weight: 600; text-decoration: none; padding: 8px">Ver<span class="sr-only"> documento de origem</span></a>' +
    '</div>' +
  '</div>' +

  '<div style="padding: 22px 24px 0; display: flex; flex-direction: column">' +
    '<div class="sec" style="padding: 12px 0 4px; display: flex; justify-content: space-between">' +
      '<span class="lbl">01 · DADOS DA CONSULTA</span>' +
      '<span style="font-size: 12px; color: #52636B" aria-live="polite">' + (r.data ? 'data conferida' : '1 campo para conferir') + '</span>' +
    '</div>' +
    se(!r.data,
    '<div style="margin: 10px 0 4px; background: #FFF6E5; border: 1px solid #8F5C00; border-radius: 14px; padding: 14px; display: flex; flex-direction: column; gap: 10px">' +
      '<span style="display: flex; gap: 8px; align-items: center; color: #8F5C00; font-weight: 600; font-size: 13px">' + ICO.alerta + 'Confira esta data</span>' +
      '<span style="display: flex; justify-content: space-between; align-items: baseline"><span style="font-size: 13px; color: #52636B">Data da consulta</span><span style="font-family: var(--f-ui); font-size: 16px; text-decoration: line-through; color: #52636B"><span class="sr-only">Data lida: </span>18/12/2025</span></span>' +
      '<span style="font-size: 13px; line-height: 1.45">A data lida é de um ano atrás, mas a receita parece nova. Era 18/12/2026?</span>' +
      '<div style="display: flex; gap: 8px">' +
        '<button type="button" data-act="dataRevisao" data-arg="fix" style="flex: 1; border: none; background: #0E4D5A; color: #FFFFFF; border-radius: 999px; padding: 12px; font-family: inherit; font-size: 14px; font-weight: 600">Sim, corrigir</button>' +
        '<button type="button" data-act="dataRevisao" data-arg="keep" style="flex: 1; border: 1px solid #7D8E92; background: #FFFFFF; color: #13232A; border-radius: 999px; padding: 12px; font-family: inherit; font-size: 14px; font-weight: 500">Manter 2025</button>' +
      '</div>' +
    '</div>') +
    cada(campos, function (f) {
      return '<div' + (f.ok ? ' class="revela"' : '') + ' style="display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 12px 0; border-bottom: 1px solid #D7DFDE">' +
        '<span style="display: flex; flex-direction: column; gap: 2px; min-width: 0"><span style="font-size: 12px; color: #52636B">' + f.label + '</span><span style="font-size: 15px; font-weight: 500">' + f.valor + '</span></span>' +
        '<span style="' + chip(f.ok) + '">' + (f.ok ? 'CONFERIDO' : 'SUGERIDO') + '</span></div>';
    }) +
  '</div>' +

  '<div style="padding: 26px 24px 0; display: flex; flex-direction: column; gap: 10px">' +
    '<div class="sec"><span class="lbl">02 · TAMBÉM ENCONTRAMOS</span></div>' +
    cada(D.itensLidos, function (i) {
      var on = !!r.sel[i.k];
      return '<div style="background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 14px; padding: 14px; display: flex; gap: 12px; align-items: flex-start">' +
        '<span style="display: flex; flex-direction: column; gap: 3px; flex-grow: 1">' +
          '<span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; color: #52636B">' + i.tipo + '</span>' +
          '<span style="font-weight: 600; font-size: 15px">' + i.nome + '</span>' +
          '<span style="font-size: 13px; color: #0E4D5A">' + i.destino + '</span>' +
        '</span>' +
        '<button type="button" data-act="itemRevisao" data-arg="' + i.k + '" aria-pressed="' + on + '" aria-label="Associar ' + esc(i.nome) + '" style="' + box(on) + '">' + (on ? '✓' : '') + '</button>' +
      '</div>';
    }) +
  '</div>' +

  '<div style="padding: 24px; margin-top: auto; display: flex; flex-direction: column; gap: 10px">' +
    (r.data
      ? '<button type="button" class="btn-primario revela" data-act="confirmarRevisao">Confirmar e salvar</button>'
      : '<span style="background: #D7DFDE; color: #52636B; text-align: center; font-weight: 600; font-size: 16px; padding: 15px; border-radius: 999px">Confira a data para salvar</span>') +
    '<span style="font-size: 12px; line-height: 1.5; color: #52636B; text-align: center">Revisado por você não significa validado por um profissional de saúde.</span>' +
  '</div>' +
'</div>';
  };
  ACOES.dataRevisao = function (arg) {
    mudar(function (s) { s.revisao.data = arg; }, true);
    // o foco vai para o botão que acabou de ser liberado
    var b = viewEl.querySelector('[data-act="confirmarRevisao"]');
    if (b) b.focus();
  };
  ACOES.itemRevisao = function (k) { mudar(function (s) { s.revisao.sel[k] = !s.revisao.sel[k]; }); };
  ACOES.confirmarRevisao = function () {
    if (!S.revisao.data) return;
    mudar(function (s) { s.revisao.salva = true; });
    if (S.seed === 'vazio' && !S.passos.documento) { concluirPasso('documento', 'Salvo'); return; }
    toast('Salvo');
    ir('#/consulta');
  };

  /* ------------------------ 06 · Detalhe da consulta --------------------- */
  TELAS.consulta = function () {
    var u = ui('/consulta', { modo: 'qr' });
    var c = consultaAtual();
    var ativo = S.vinculo === 'ativo';
    var an = S.anotacao;
    var kv = function (k, v) { return '<div class="kv"><span>' + k + '</span><span>' + v + '</span></div>'; };

    var qr = '<div style="align-self: center; width: 160px; height: 160px; display: grid; grid-template-columns: repeat(8, minmax(0, 1fr)); gap: 3px; padding: 10px; border: 1px solid #D7DFDE; border-radius: 12px; background: #FFFFFF" role="img" aria-label="QR code de vínculo">' +
      cada(D.qrConsulta.split(''), function (b) { return '<span style="background: ' + (b === '1' ? '#13232A' : 'transparent') + '; border-radius: 1px"></span>'; }) + '</div>';

    var vinculo = ativo
      ? '<div class="revela" style="background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 20px; padding: 18px; display: flex; flex-direction: column; gap: 12px">' +
          '<span style="display: flex; gap: 12px; align-items: center">' +
            '<span style="width: 44px; height: 44px; border-radius: 999px; background: #0E4D5A; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-weight: 600" aria-hidden="true">HP</span>' +
            '<span style="display: flex; flex-direction: column; gap: 2px; flex-grow: 1"><span style="font-weight: 600; font-size: 15px">Dra. Helena Prado</span><span style="font-size: 13px; color: #1E7A4C">Vinculada · abriu às 16h04</span></span>' +
          '</span>' +
          '<span style="font-size: 13px; line-height: 1.5; color: #52636B">Acesso: esta consulta e exames do tratamento' + (S.saudeMental ? ' · saúde mental incluída por você' : ' · saúde mental continua privada') + ' · até 19/12, 23h59.</span>' +
          '<button type="button" data-act="revogar" style="align-self: flex-start; border: 1px solid #BE3329; background: #FFFFFF; color: #BE3329; border-radius: 999px; padding: 10px 16px; font-family: inherit; font-size: 14px; font-weight: 600">Revogar acesso</button>' +
        '</div>'
      : se(S.vinculo === 'revogado', '<p role="status" style="margin: 0; font-size: 13px; line-height: 1.5; color: #52636B; border-left: 2px solid #7D8E92; padding-left: 12px">Você revogou o acesso da Dra. Helena. Ela não vê mais esta consulta. Para liberar de novo, gere um novo vínculo.</p>') +
        '<div style="background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 20px; padding: 18px; display: flex; flex-direction: column; gap: 14px">' +
          '<span style="font-size: 14px; line-height: 1.5">Vincule a Dra. Helena a esta consulta. Ela passa a ver só o que você liberar e pode deixar anotações para você.</span>' +
          pilulas([
            { rotulo: 'QR code', act: 'modoVinculo', arg: 'qr', on: u.modo === 'qr', pad: '10px' },
            { rotulo: 'Token', act: 'modoVinculo', arg: 'token', on: u.modo === 'token', pad: '10px' }
          ], 'background: #F6F7F4; border: none') +
          (u.modo === 'qr' ? qr
            : '<div style="align-self: center; font-family: var(--f-ui); font-size: 30px; letter-spacing: 0.12em; color: #0E4D5A; padding: 18px 0" aria-label="Token ' + D.token.split('').join(' ') + '">' + D.token + '</div>') +
          '<span style="font-size: 13px; line-height: 1.5; color: #52636B">Ela verá: esta consulta e os exames do tratamento de hipotireoidismo. Válido até o fim do dia 19/12.</span>' +
          '<div style="display: flex; gap: 12px; align-items: center; border-top: 1px solid #D7DFDE; padding-top: 12px">' +
            '<span style="flex-grow: 1; display: flex; flex-direction: column; gap: 2px"><span style="display: flex; gap: 6px; align-items: center; font-weight: 600; font-size: 14px">' + ICO.cadeado + 'Saúde mental · privado por padrão</span><span id="sm-ajuda" style="font-size: 12px; line-height: 1.45; color: #52636B">Só entra se você incluir. Mostra as datas da psicologia, sem o conteúdo das sessões.</span></span>' +
            '<button type="button" class="switch" data-act="incluirSaudeMental" aria-pressed="' + !!S.saudeMental + '" aria-label="Incluir saúde mental no compartilhamento" aria-describedby="sm-ajuda"><span></span></button>' +
          '</div>' +
          '<button type="button" data-act="vincularPaciente" style="border: none; background: #0E4D5A; color: #FFFFFF; border-radius: 999px; padding: 14px; font-family: inherit; font-size: 15px; font-weight: 600">Liberar acesso para a Dra. Helena</button>' +
        '</div>';

    var anotacao = an.salva
      ? '<div class="revela" style="border-left: 2px solid #0E4D5A; padding: 4px 0 4px 16px; display: flex; flex-direction: column; gap: 8px">' +
          '<span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; color: #52636B">ANOTAÇÃO DA MÉDICA · SINCRONIZADA ' + (an.hora || '16H41').toUpperCase() + '</span>' +
          '<span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 19px; line-height: 1.35; white-space: pre-line">“' + esc(an.texto) + '”</span>' +
          '<span style="font-size: 12px; color: #52636B">Escrita pela Dra. Helena · você não pode editar, só ela.</span>' +
        '</div>'
      : se(ativo, '<p style="margin: 0; font-size: 13px; line-height: 1.5; color: #52636B; border-left: 2px solid #D7DFDE; padding-left: 14px">A Dra. Helena ainda não deixou anotação. Quando ela salvar, aparece aqui.</p>');

    var temItens = c.sel.ex || c.sel.enc;
    return '' +
'<div class="screen">' +
  '<div style="background: #0E4D5A; color: #FFFFFF; padding: 18px 16px 26px; display: flex; flex-direction: column; gap: 14px">' +
    '<div style="display: flex; justify-content: space-between; align-items: center">' +
      '<a href="#/painel" aria-label="Voltar" class="icon-btn" style="color: #FFFFFF">' + ICO.voltar + '</a>' +
      '<span style="display: flex; gap: 10px; align-items: center">' +
      '<a href="#/consulta/nova" data-act="editarConsulta" style="color: #FFFFFF; text-decoration: none; font-size: 14px; font-weight: 600; border: 1px solid rgba(255,255,255,0.45); border-radius: 999px; padding: 9px 16px">Editar</a></span>' +
    '</div>' +
    '<div style="padding: 0 8px; display: flex; flex-direction: column; gap: 6px">' +
      '<span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; color: #C9D8DA">RETORNO · ' + c.dataLonga + ' · 16H</span>' +
      '<h1 style="margin: 0; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 36px; line-height: 1.05">Endocrinologia</h1>' +
      '<span style="font-size: 15px; color: #C9D8DA">Dra. Helena Prado · Clínica Aurora</span>' +
    '</div>' +
  '</div>' +

  '<div style="padding: 24px 24px 0; display: flex; flex-direction: column">' +
    '<div class="sec" style="padding: 12px 0 2px"><span class="lbl">01 · DADOS</span></div>' +
    kv('Tipo de profissional', 'Médica') +
    kv('Registro', 'CRM 000000-SP') +
    kv('Endereço', 'Rua das Acácias, 120 · São Paulo') +
    kv('Origem', 'Foto da receita · revisada por você') +
    se(c.sel.med, kv('Medicação', 'Levotiroxina 75 mcg · manter')) +
    se(c.sel.par, '<div style="display: flex; flex-direction: column; gap: 4px; padding: 11px 0; border-bottom: 1px solid #D7DFDE; font-size: 14px"><span style="color: #52636B">Parecer médico</span><span style="font-weight: 500; line-height: 1.45">Paciente com ganho de peso repentino, queda de cabelo e fadiga intensa.</span></div>') +
  '</div>' +

  '<div style="padding: 26px 24px 0; display: flex; flex-direction: column; gap: 10px">' +
    '<div class="sec"><span class="lbl">02 · PEDIDOS E ENCAMINHAMENTOS</span></div>' +
    se(c.sel.ex,
    '<a href="#/historico" data-act="historicoExames" style="display: flex; gap: 12px; align-items: center; background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 14px; padding: 14px; text-decoration: none; color: #13232A">' +
      '<span style="display: flex; flex-direction: column; gap: 3px; flex-grow: 1"><span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; color: #52636B">PEDIDO DE EXAME</span><span style="font-weight: 600; font-size: 15px">TSH e T4 livre</span><span style="font-size: 13px; color: #0E4D5A">No módulo de exames · coleta até fev/2027</span></span><span style="font-size: 20px" aria-hidden="true">›</span>' +
    '</a>') +
    se(c.sel.enc,
    '<a href="#/consulta/nova" data-act="preAgendar" style="display: flex; gap: 12px; align-items: center; background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 14px; padding: 14px; text-decoration: none; color: #13232A">' +
      '<span style="display: flex; flex-direction: column; gap: 3px; flex-grow: 1"><span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; color: #52636B">ENCAMINHAMENTO</span><span style="font-weight: 600; font-size: 15px">Nutrição</span><span style="font-size: 13px; color: #8F5C00">Ainda sem data · pré-agendar</span></span><span style="font-size: 20px" aria-hidden="true">›</span>' +
    '</a>') +
    se(!temItens, '<p style="margin: 0; font-size: 13px; color: #52636B">Nenhum pedido associado a esta consulta.</p>') +
    '<a href="#/consulta/nova" data-act="novaConsulta" data-arg="foto" style="text-align: center; border: 1px dashed #7D8E92; border-radius: 14px; padding: 13px; text-decoration: none; color: #0E4D5A; font-weight: 600; font-size: 14px">+ Adicionar pedido médico, exame ou encaminhamento</a>' +
  '</div>' +

  '<div style="padding: 26px 24px 0; display: flex; flex-direction: column; gap: 12px">' +
    '<div class="sec"><span class="lbl">03 · SUA MÉDICA NO OPEN HEALTH</span></div>' +
    vinculo + anotacao +
  '</div>' +

  '<div style="padding: 26px 24px 0; display: flex; flex-direction: column; gap: 10px">' +
    '<div class="sec"><span class="lbl">04 · ARQUIVOS</span></div>' +
    '<div style="display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #D7DFDE; font-size: 14px"><span>receita_clinica_aurora.jpg</span><span style="color: #52636B">origem</span></div>' +
    '<div style="display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #D7DFDE; font-size: 14px"><span>Informações adicionais</span><span style="color: #52636B">“Cansaço à tarde”</span></div>' +
  '</div>' +

  '<div style="padding: 24px; margin-top: auto">' +
    '<a href="#/acompanhante" data-act="abrirAcompanhante" data-arg="depois" style="display: flex; gap: 14px; align-items: center; text-decoration: none; color: #13232A; border: 1px solid #13232A; border-radius: 16px; padding: 16px">' +
      '<span style="flex-shrink: 0; width: 40px; height: 40px; border-radius: 999px; background: #F26A4B; display: flex; align-items: center; justify-content: center">' + ICO.chat + '</span>' +
      '<span style="display: flex; flex-direction: column; gap: 2px; flex-grow: 1"><span style="font-weight: 600; font-size: 15px">Ficou alguma dúvida?</span><span style="font-size: 13px; color: #52636B">Seu acompanhante explica e anota para o próximo retorno</span></span>' +
      '<span style="font-size: 22px" aria-hidden="true">›</span>' +
    '</a>' +
  '</div>' +
'</div>';
  };
  ACOES.modoVinculo = function (arg) { mudarUI('/consulta', function (u) { u.modo = arg; }); };
  ACOES.vincularPaciente = function () {
    mudar(function (s) { s.vinculo = 'ativo'; }, true);
    toast('Dra. Helena vinculada');
    var b = viewEl.querySelector('[data-act="revogar"]');
    if (b) b.focus();
  };
  ACOES.incluirSaudeMental = function () {
    mudar(function (s) { s.saudeMental = !s.saudeMental; });
    toast(S.saudeMental ? 'Saúde mental incluída neste compartilhamento' : 'Saúde mental continua privada');
  };
  ACOES.revogar = function () {
    // revogar encerra tudo; num novo vínculo a saúde mental volta a ser privada
    mudar(function (s) { s.vinculo = 'revogado'; s.saudeMental = false; }, true);
    toast('Acesso revogado');
    var b = viewEl.querySelector('[data-act="vincularPaciente"]');
    if (b) b.focus();
  };
  ACOES.editarConsulta = function () { ACOES.novaConsulta('manual'); };
  ACOES.preAgendar = function () {
    var u = ui('/consulta/nova', { modo: 'foto', consent: false });
    u.modo = 'manual'; u.preNutri = true; u.preCheckup = false; u.lendo = false; u.gravando = false;
    ir('#/consulta/nova');
  };
  ACOES.abrirAcompanhante = function (arg) { ui('/acompanhante', { modo: 'antes' }).modo = arg || 'antes'; ir('#/acompanhante'); };

  /* -------------------- 07 · Acompanhante inteligente -------------------- */
  TELAS.acompanhante = function () {
    var u = ui('/acompanhante', { modo: 'antes' });
    var antes = u.modo === 'antes';
    var n = D.perguntas.filter(function (p, i) { return !!S.perguntas[i]; }).length + (S.duvidaDose ? 1 : 0) + S.duvidas.length;
    var an = S.anotacao;
    var balao = 'background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 4px 18px 18px 18px; padding: 14px 16px; font-size: 15px; line-height: 1.5';

    var conteudo = antes
      ? '<div style="' + balao + '">Olhei seu tratamento, os 4 resultados de TSH e o parecer da última consulta (ganho de peso, queda de cabelo e fadiga). Separei <b>4 perguntas</b> que costumam fazer diferença no retorno:</div>' +
        cada(D.perguntas, function (p, i) {
          var on = !!S.perguntas[i];
          return '<div style="background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 16px; padding: 14px; display: flex; flex-direction: column; gap: 10px">' +
            '<span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; color: #52636B">' + p.base + '</span>' +
            '<span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 18px; line-height: 1.3">“' + p.texto + '”</span>' +
            '<button type="button" data-act="marcarPergunta" data-arg="' + i + '" aria-pressed="' + on + '" style="align-self: flex-start; border-radius: 999px; padding: 9px 14px; font-family: inherit; font-size: 13px; font-weight: 600; transition: background-color 180ms ease; ' + (on ? 'background: #E3F0E9; color: #1E7A4C; border: 1px solid #E3F0E9' : 'background: #FFFFFF; color: #0E4D5A; border: 1px solid #0E4D5A') + '">' + (on ? '✓ Na lista da consulta' : '+ Levar para a consulta') + '</button>' +
          '</div>';
        }) +
        '<div class="sec" style="display: flex; justify-content: space-between; align-items: center">' +
          '<span style="font-size: 14px" aria-live="polite"><b>' + (n === 1 ? '1 pergunta' : n + ' perguntas') + '</b> na sua lista para a consulta</span>' +
          '<a href="#/consulta" style="font-size: 14px; font-weight: 600; text-decoration: none">Ver lista</a>' +
        '</div>'
      : '<div style="border-left: 2px solid #0E4D5A; padding: 2px 0 2px 14px; display: flex; flex-direction: column; gap: 4px">' +
          '<span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; color: #52636B">O QUE A DRA. HELENA ANOTOU</span>' +
          (an.salva
            ? '<span style="font-size: 14px; line-height: 1.45; color: #52636B; white-space: pre-line">“' + esc(an.texto) + '”</span>'
            : '<span style="font-size: 14px; line-height: 1.45; color: #52636B">A Dra. Helena ainda não deixou anotação nesta consulta. Quando ela salvar, eu te ajudo a entender.</span>') +
        '</div>' +
        se(an.salva,
        '<div style="' + balao + '; line-height: 1.55; display: flex; flex-direction: column; gap: 10px">' +
          '<span>Em outras palavras:</span>' +
          '<span>· Continue tomando a levotiroxina como já está tomando.</span>' +
          '<span>· O pedido de TSH e T4 livre já está em Exames, para coletar até fevereiro.</span>' +
          '<span>· A nutrição entra antes do próximo retorno. Quer pré-agendar agora?</span>' +
          se(an.texto.trim() !== D.anotacaoPadrao, '<span style="font-size: 13px; color: #52636B">A anotação mudou depois da consulta. Se algo não ficou claro, vire pergunta para o próximo retorno.</span>') +
        '</div>') +
        '<div style="background: #FFF6E5; border: 1px solid #8F5C00; border-radius: 16px; padding: 14px; display: flex; flex-direction: column; gap: 8px">' +
          '<span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; color: #8F5C00">FICOU SEM RESPOSTA</span>' +
          '<span style="font-size: 14px; line-height: 1.5">Você tinha marcado a pergunta sobre o cansaço à tarde, e a anotação não fala dela. Deixo na lista do próximo retorno?</span>' +
          '<button type="button" data-act="deixarNaLista" aria-pressed="' + S.semResposta + '" style="align-self: flex-start; border-radius: 999px; padding: 11px 16px; font-family: inherit; font-size: 14px; font-weight: 600; ' + (S.semResposta ? 'background: #E3F0E9; color: #1E7A4C; border: 1px solid #E3F0E9' : 'border: none; background: #0E4D5A; color: #FFFFFF') + '">' + (S.semResposta ? '✓ Na lista do próximo retorno' : 'Deixar na lista') + '</button>' +
        '</div>' +
        '<a href="#/consulta/nova" data-act="preAgendar" class="btn-contorno">Pré-agendar nutrição</a>';

    return '' +
'<div class="screen">' +
  topoVoltar('#/painel') +
  '<div style="padding: 6px 24px 0; display: flex; gap: 14px; align-items: center">' +
    '<span style="flex-shrink: 0; width: 52px; height: 52px; border-radius: 999px; background: #F26A4B; display: flex; align-items: center; justify-content: center">' + ICO.chatGrande + '</span>' +
    '<span style="display: flex; flex-direction: column; gap: 2px"><span class="lbl">SEU ACOMPANHANTE</span><h1 style="margin: 0; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 30px; line-height: 1.05">Bora chegar preparada.</h1></span>' +
  '</div>' +
  '<div style="padding: 18px 24px 0">' +
    pilulas([
      { rotulo: 'Antes do retorno', act: 'modoAcomp', arg: 'antes', on: antes, pad: '11px 6px' },
      { rotulo: 'Depois da consulta', act: 'modoAcomp', arg: 'depois', on: !antes, pad: '11px 6px' }
    ]) +
  '</div>' +
  '<div class="revela" style="padding: 20px 24px 0; display: flex; flex-direction: column; gap: 12px">' + conteudo + '</div>' +

  '<div style="padding: 22px 24px 0; display: flex; flex-direction: column; gap: 10px">' +
    '<div class="sec"><span class="lbl">TEM OUTRA DÚVIDA?</span></div>' +
    '<div aria-live="polite" style="display: flex; flex-direction: column; gap: 10px">' +
    se(S.duvidaDose,
      '<div style="align-self: flex-end; max-width: 80%; background: #0E4D5A; color: #FFFFFF; border-radius: 18px 4px 18px 18px; padding: 12px 14px; font-size: 15px; line-height: 1.45">Posso aumentar a dose por conta própria?</div>' +
      '<div style="' + balao + '; display: flex; flex-direction: column; gap: 10px">' +
        '<span>Essa é com a sua médica: a dose depende dos seus exames e de como você está se sentindo, e mudar sozinha pode atrapalhar o tratamento.</span>' +
        '<span>Transformei sua dúvida em pergunta para o retorno:</span>' +
        '<span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 17px; line-height: 1.3">“' + D.perguntaDose + '”</span>' +
        '<span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; color: #1E7A4C">✓ ADICIONADA À SUA LISTA</span>' +
      '</div>') +
    se(u.t4,
      '<div style="align-self: flex-end; max-width: 80%; background: #0E4D5A; color: #FFFFFF; border-radius: 18px 4px 18px 18px; padding: 12px 14px; font-size: 15px; line-height: 1.45">O que é T4 livre?</div>' +
      '<div style="' + balao + '">É um dos hormônios produzidos pela tireoide. Seu laudo traz o valor e a faixa de referência do laboratório; o que isso significa no seu caso, quem avalia é a sua médica.</div>') +
    cada(u.msgs || [], respostaDuvida) +
    '</div>' +
    '<div style="display: flex; flex-wrap: wrap; gap: 8px">' +
      '<button type="button" data-act="perguntarDose" style="border: 1px solid #0E4D5A; background: #FFFFFF; color: #0E4D5A; border-radius: 999px; padding: 10px 14px; font-family: inherit; font-size: 14px; font-weight: 500">Posso aumentar a dose por conta própria?</button>' +
      '<button type="button" data-act="perguntarT4" style="border: 1px solid #D7DFDE; background: #FFFFFF; color: #13232A; border-radius: 999px; padding: 10px 14px; font-family: inherit; font-size: 14px">O que é T4 livre?</button>' +
    '</div>' +
    '<div style="display: flex; gap: 8px; align-items: center; background: #FFFFFF; border: 1px solid #7D8E92; border-radius: 999px; padding: 6px 6px 6px 16px">' +
      '<label for="duvida" class="sr-only">Escreva sua dúvida</label>' +
      '<input id="duvida" type="text" data-enter="enviarDuvida" autocomplete="off" placeholder="Escreva sua dúvida…" style="flex-grow: 1; border: none; font-family: inherit; font-size: 16px; color: #13232A; background: transparent; min-width: 0">' +
      '<button type="button" data-act="enviarDuvida" aria-label="Enviar" style="width: 44px; height: 44px; flex-shrink: 0; border-radius: 999px; border: none; background: #0E4D5A; color: #FFFFFF; display: flex; align-items: center; justify-content: center">' + ICO.enviar + '</button>' +
    '</div>' +
  '</div>' +

  '<div style="margin-top: auto; padding: 20px 24px 24px">' +
    '<div style="border-top: 1px solid #D7DFDE; padding-top: 14px; font-size: 12px; line-height: 1.55; color: #52636B">Eu te ajudo a perguntar, não substituo orientação profissional. Não faço diagnóstico, não mudo dose e não digo se um exame está bom ou ruim. <b style="color: #BE3329">Sinal de urgência? Ligue 192.</b> Apoio emocional: <a href="tel:188" style="font-weight: 600">CVV 188</a>.</div>' +
  '</div>' +
'</div>';
  };
  /* Classifica a dúvida livre: pedido de ajuda em crise tem resposta própria (R1.8) */
  var CRISE = /suic|me matar|morrer|quero sumir|sumir de vez|acabar com tudo|n[aã]o aguento|me machucar|me cortar|autoles|crise|p[aâ]nico|desesper|sem sa[ií]da/i;
  function tipoDuvida(t) { return CRISE.test(t) ? 'crise' : 'lista'; }
  function respostaDuvida(m) {
    var bolha = '<div style="align-self: flex-end; max-width: 80%; background: #0E4D5A; color: #FFFFFF; border-radius: 18px 4px 18px 18px; padding: 12px 14px; font-size: 15px; line-height: 1.45">' + esc(m.t) + '</div>';
    if (m.tipo === 'crise') {
      // Pedido de ajuda: não vira pergunta para a médica (é privado) e mostra os canais de apoio
      return bolha +
        '<div role="alert" style="background: #FFFFFF; border: 1px solid #BE3329; border-radius: 4px 18px 18px 18px; padding: 14px 16px; font-size: 15px; line-height: 1.5; display: flex; flex-direction: column; gap: 10px">' +
          '<span>Sinto muito que você esteja passando por isso. Você não precisa lidar com isso sozinha agora.</span>' +
          '<a href="tel:188" style="display: block; text-align: center; background: #0E4D5A; color: #FFFFFF; border-radius: 999px; padding: 13px; font-weight: 600; text-decoration: none">Ligar para o CVV 188</a>' +
          '<span style="font-size: 14px; color: #52636B">Apoio emocional 24 horas, ligação gratuita. Também dá para conversar por chat em cvv.org.br.</span>' +
          '<a href="tel:192" style="display: block; text-align: center; border: 1px solid #BE3329; color: #BE3329; border-radius: 999px; padding: 12px; font-weight: 600; text-decoration: none">Risco imediato? Ligue 192</a>' +
          '<span style="font-size: 13px; color: #52636B">Se fizer sentido, fale também com a Dra. Renata Alves. Esta conversa não entra na lista da consulta.</span>' +
        '</div>';
    }
    return bolha +
      '<div style="background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 4px 18px 18px 18px; padding: 14px 16px; font-size: 15px; line-height: 1.5">Boa pergunta para levar à Dra. Helena. Anotei na sua lista do próximo retorno, do jeito que você escreveu.</div>';
  }
  ACOES.modoAcomp = function (arg) { mudarUI('/acompanhante', function (u) { u.modo = arg; }); };
  ACOES.marcarPergunta = function (i) {
    var on = !S.perguntas[i];
    mudar(function (s) { s.perguntas[i] = on; });
    toast(on ? 'Adicionada à lista da consulta' : 'Removida da lista');
  };
  ACOES.perguntarDose = function () {
    if (S.duvidaDose) { toast('Essa pergunta já está na sua lista'); return; }
    mudar(function (s) { s.duvidaDose = true; });
  };
  ACOES.perguntarT4 = function () { mudarUI('/acompanhante', function (u) { u.t4 = true; }); };
  ACOES.deixarNaLista = function () {
    mudar(function (s) { s.semResposta = !s.semResposta; });
    if (S.semResposta) toast('Salvo na lista do próximo retorno');
  };
  ACOES.enviarDuvida = function () {
    var campo = document.getElementById('duvida');
    if (!campo || !campo.value.trim()) { if (campo) campo.focus(); return; }
    var texto = campo.value.trim();
    campo.value = '';
    var tipo = tipoDuvida(texto);
    var u = ui('/acompanhante', { modo: 'antes' });
    (u.msgs = u.msgs || []).push({ t: texto, tipo: tipo });
    mudar(function (s) { if (tipo === 'lista') s.duvidas.push(texto); }, true);
    var c2 = document.getElementById('duvida'); if (c2) c2.focus();
  };

  /* ---------------------------- 08 · Histórico --------------------------- */
  TELAS.historico = function () {
    var u = ui('/historico', { aba: 'consultas', vista: 'linha' });
    var vazio = S.seed === 'vazio';
    var c = consultaAtual();
    var dot = function (on) { return 'width: 11px; height: 11px; border-radius: 999px; ' + (on ? 'background: #F26A4B' : 'background: #F6F7F4; border: 2px solid #0E4D5A'); };

    var atual = Object.assign({}, D.historicoConsultas[0], {
      extra: 'Hoje' + (S.vinculo === 'ativo' ? ' · médica vinculada' : ''),
      dia: c.dataCurta.slice(0, 2), mes: 'DEZ'
    });
    if (c.ano === '2025') atual.extra = '18/12/2025 · data mantida por você';
    var consultas = vazio
      ? (c.salva ? [atual] : [])
      : [atual].concat(D.historicoConsultas.slice(1));
    var exames = vazio ? [] : D.historicoExames;
    var nPrest = {}; consultas.forEach(function (x) { nPrest[x.prof.split(' · ')[0]] = 1; });
    var stats = vazio ? [String(consultas.length), '0', String(consultas.length)] : [String(consultas.length), '9', String(Object.keys(nPrest).length)];
    var temPrivado = consultas.some(function (x) { return x.privado; });
    var seloPrivado = '<span style="display: inline-flex; align-items: center; gap: 4px; font-size: 11px; font-weight: 600; letter-spacing: 0.08em; text-transform: uppercase; color: #52636B; border: 1px solid #D7DFDE; border-radius: 999px; padding: 3px 8px; background: #FFFFFF">' + ICO.cadeado + 'Privado</span>';
    var abaC = u.aba === 'consultas';

    var lista;
    if (abaC && consultas.length === 0) lista = '<div style="padding: 14px 24px 24px">' + blocoVazio() + '</div>';
    else if (abaC && u.vista === 'linha') {
      lista = '<div style="padding: 10px 24px 24px; display: flex; flex-direction: column">' + cada(consultas, function (x) {
        var tag = x.privado ? 'div' : 'a';
        return '<' + tag + (x.privado ? ' aria-label="Psicologia, ' + x.dia + ' de ' + x.mes.toLowerCase() + ', privado"' : ' href="#/consulta"') + ' style="display: flex; gap: 14px; text-decoration: none; color: #13232A">' +
          '<span style="width: 44px; flex-shrink: 0; padding-top: 16px; display: flex; flex-direction: column; align-items: flex-start"><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 22px; line-height: 1">' + x.dia + '</span><span style="font-family: var(--f-ui); font-size: 10px; color: #52636B">' + x.mes + '</span></span>' +
          '<span style="width: 12px; flex-shrink: 0; display: flex; flex-direction: column; align-items: center" aria-hidden="true"><span style="width: 1px; height: 20px; background: #D7DFDE"></span><span style="' + dot(x.atual) + '"></span><span style="width: 1px; flex-grow: 1; background: #D7DFDE"></span></span>' +
          '<span style="flex-grow: 1; padding: 14px 0; border-bottom: 1px solid #D7DFDE; display: flex; flex-direction: column; gap: 3px"><span style="display: flex; justify-content: space-between; gap: 8px; align-items: center"><span style="font-weight: 600; font-size: 15px">' + x.esp + '</span>' + se(x.privado, seloPrivado) + '</span><span style="font-size: 13px; color: #52636B">' + x.prof + '</span>' + se(x.extra, '<span style="font-size: 12px; color: #0E4D5A">' + x.extra + '</span>') + '</span>' +
        '</' + tag + '>';
      }) + '</div>';
    } else if (abaC) {
      lista = '<div style="padding: 14px 24px 24px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px">' + cada(consultas, function (x) {
        if (x.privado) return '<div style="background: #FFFFFF; border: 1px dashed #7D8E92; border-radius: 16px; padding: 14px; color: #13232A; display: flex; flex-direction: column; gap: 6px; min-height: 120px"><span style="display: flex; justify-content: space-between; gap: 6px; align-items: center"><span style="font-size: 10px; color: #52636B">' + x.dia + ' ' + x.mes + '</span>' + seloPrivado + '</span><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 19px; line-height: 1.15">' + x.esp + '</span><span style="font-size: 12px; color: #52636B; margin-top: auto">' + x.prof + '</span></div>';
        return '<a href="#/consulta" style="background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 16px; padding: 14px; text-decoration: none; color: #13232A; display: flex; flex-direction: column; gap: 6px; min-height: 120px">' +
          '<span style="font-family: var(--f-ui); font-size: 10px; color: #52636B">' + x.dia + ' ' + x.mes + '</span>' +
          '<span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 19px; line-height: 1.15">' + x.esp + '</span>' +
          '<span style="font-size: 12px; color: #52636B; margin-top: auto">' + x.prof + '</span></a>';
      }) + '</div>';
    } else if (exames.length === 0) {
      lista = '<div style="padding: 14px 24px 24px; display: flex; flex-direction: column; gap: 12px">' +
        se(c.salva && c.sel.ex, '<div style="background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 14px; padding: 14px; display: flex; flex-direction: column; gap: 3px"><span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; color: #52636B">PEDIDO DE EXAME</span><span style="font-weight: 600; font-size: 15px">TSH e T4 livre</span><span style="font-size: 13px; color: #8F5C00">Aguardando coleta · até fev/2027</span></div>') +
        blocoVazio() + '</div>';
    } else {
      lista = '<div style="padding: 14px 24px 24px; display: flex; flex-direction: column; gap: 10px">' +
        '<span class="lbl">EXAMES REPETIDOS · EVOLUÇÃO</span>' +
        '<a href="#/exame" style="background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 16px; padding: 16px; text-decoration: none; color: #13232A; display: flex; flex-direction: column; gap: 8px; position: relative">' +
          '<span style="position: absolute; top: 0; right: 18px; width: 10px; height: 24px; background: #F26A4B" aria-hidden="true"></span>' +
          '<span style="display: flex; justify-content: space-between; align-items: baseline; padding-right: 24px"><span style="font-weight: 600; font-size: 16px">TSH</span><span style="font-size: 12px; color: #52636B">4 resultados</span></span>' +
          '<span style="display: flex; align-items: flex-end; gap: 14px">' +
            '<span style="display: flex; flex-direction: column"><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 34px; line-height: 1; color: #0E4D5A">2,8</span><span style="font-family: var(--f-ui); font-size: 10px; color: #52636B">mUI/L · NOV</span></span>' +
            '<svg width="180" height="52" viewBox="0 0 180 52" aria-hidden="true"><rect x="0" y="24" width="180" height="22" fill="#0E4D5A" opacity="0.07"></rect><polyline points="6,6 62,18 118,27 172,33" fill="none" stroke="#0E4D5A" stroke-width="1.5"></polyline><circle cx="6" cy="6" r="2.5" fill="#0E4D5A"></circle><circle cx="62" cy="18" r="2.5" fill="#0E4D5A"></circle><circle cx="118" cy="27" r="2.5" fill="#0E4D5A"></circle><circle cx="172" cy="33" r="4.5" fill="#F26A4B"></circle></svg>' +
          '</span>' +
          '<span style="font-family: var(--f-ui); font-size: 11px; color: #52636B">MAR 6,8 · JUN 4,9 · SET 3,6 · NOV 2,8</span>' +
        '</a>' +
        '<a href="#/exame" style="background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 16px; padding: 16px; text-decoration: none; color: #13232A; display: flex; flex-direction: column; gap: 8px">' +
          '<span style="display: flex; justify-content: space-between; align-items: baseline"><span style="font-weight: 600; font-size: 16px">T4 livre</span><span style="font-size: 12px; color: #52636B">2 resultados</span></span>' +
          '<span style="display: flex; align-items: flex-end; gap: 14px">' +
            '<span style="display: flex; flex-direction: column"><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 34px; line-height: 1; color: #0E4D5A">1,2</span><span style="font-family: var(--f-ui); font-size: 10px; color: #52636B">ng/dL · NOV</span></span>' +
            '<svg width="180" height="52" viewBox="0 0 180 52" aria-hidden="true"><rect x="0" y="14" width="180" height="26" fill="#0E4D5A" opacity="0.07"></rect><polyline points="6,34 172,22" fill="none" stroke="#0E4D5A" stroke-width="1.5"></polyline><circle cx="6" cy="34" r="2.5" fill="#0E4D5A"></circle><circle cx="172" cy="22" r="4.5" fill="#F26A4B"></circle></svg>' +
          '</span>' +
          '<span style="font-family: var(--f-ui); font-size: 11px; color: #52636B">MAR 0,8 · NOV 1,2</span>' +
        '</a>' +
        '<span class="lbl" style="margin-top: 10px">LINHA DO TEMPO</span>' +
        '<div style="display: flex; flex-direction: column">' + cada(exames, function (e) {
          return '<a href="#/exame" style="display: flex; gap: 14px; padding: 12px 0; border-bottom: 1px solid #D7DFDE; text-decoration: none; color: #13232A; align-items: center">' +
            '<span style="width: 44px; flex-shrink: 0; font-family: var(--f-ui); font-size: 11px; color: #52636B">' + e.data + '</span>' +
            '<span style="flex-grow: 1; display: flex; flex-direction: column; gap: 2px"><span style="font-weight: 600; font-size: 14px">' + e.nome + '</span><span style="font-size: 12px; color: #52636B">' + e.lab + '</span></span>' +
            '<span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; border: 1px solid #D7DFDE; border-radius: 999px; padding: 4px 8px; color: #52636B">' + e.tipo + '</span></a>';
        }) + '</div>' +
      '</div>';
    }

    var stat = function (n, rot, borda) {
      return '<div style="padding: 12px 0' + (borda ? ' 12px 12px; border-left: 1px solid #D7DFDE' : '') + '; display: flex; flex-direction: column; gap: 2px"><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 30px; line-height: 1">' + n + '</span><span style="font-size: 12px; color: #52636B">' + rot + '</span></div>';
    };
    var filtro = function (t, on) { return '<span style="font-size: 13px; border-radius: 999px; padding: 7px 12px; ' + (on ? 'font-weight: 600; background: #13232A; color: #FFFFFF' : 'border: 1px solid #D7DFDE; background: #FFFFFF') + '">' + t + '</span>'; };

    return '' +
'<div class="screen">' +
  '<div style="padding: 22px 24px 0; display: flex; flex-direction: column; gap: 14px">' +
    '<div style="display: flex; justify-content: space-between; align-items: center">' +
      '<h1 style="margin: 0; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 36px; line-height: 1.05">Histórico</h1>' +
    '</div>' +
    '<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border-top: 1px solid #13232A; border-bottom: 1px solid #D7DFDE">' +
      stat(stats[0], 'consultas em 2026') + stat(stats[1], 'exames', true) + stat(stats[2], 'prestadores', true) +
    '</div>' +
    pilulas([
      { rotulo: 'Consultas', act: 'abaHist', arg: 'consultas', on: abaC },
      { rotulo: 'Exames', act: 'abaHist', arg: 'exames', on: !abaC }
    ]) +
    '<div style="display: flex; justify-content: space-between; align-items: center; gap: 10px">' +
      '<div style="display: flex; gap: 6px; overflow: hidden" aria-label="Filtros">' + filtro('Todos', true) + filtro('Tireoide') + filtro('2026') + '</div>' +
      se(abaC, '<button type="button" data-act="vistaHist" style="flex-shrink: 0; border: none; background: none; color: #0E4D5A; font-family: inherit; font-size: 13px; font-weight: 600; padding: 10px 0">' + (u.vista === 'linha' ? 'Ver em cards' : 'Ver linha do tempo') + '</button>') +
    '</div>' +
  '</div>' +
  '<div class="revela">' + lista + '</div>' +
  se(abaC && temPrivado,
  '<div style="padding: 0 24px 24px; display: flex; flex-direction: column; gap: 8px; font-size: 12px; line-height: 1.55; color: #52636B">' +
    '<span style="display: flex; gap: 8px; align-items: flex-start">' + ICO.cadeado + '<span>Saúde mental é privada por padrão: não aparece para profissionais vinculados nem na carteira de emergência. Só entra num compartilhamento se você incluir.</span></span>' +
    '<span>Precisa conversar agora? <a href="tel:188" style="font-weight: 600">CVV 188</a>, 24 horas, ligação gratuita. Em emergência, <a href="tel:192" style="font-weight: 600; color: #BE3329">ligue 192</a>.</span>' +
  '</div>') +
  tabbar('/historico') +
'</div>';
  };
  ACOES.abaHist = function (arg) { mudarUI('/historico', function (u) { u.aba = arg; }); };
  ACOES.vistaHist = function () { mudarUI('/historico', function (u) { u.vista = u.vista === 'linha' ? 'cards' : 'linha'; }); };

  /* ------------------------- 09 · Detalhe do exame ----------------------- */
  TELAS.exame = function () {
    var u = ui('/exame', { sel: 3 });
    var d = D.tsh;
    var cur = d[u.sel];
    var f = function (i) { return u.sel === i ? '#F26A4B' : '#0E4D5A'; };
    var ponto = function (p, i) {
      return '<text x="' + p.x + '" y="' + (p.y - 14) + '" text-anchor="middle" font-family="Funnel Display, sans-serif" font-weight="600" font-size="16" fill="#13232A">' + p.v + '</text>' +
        '<circle cx="' + p.x + '" cy="' + p.y + '" r="6" fill="' + f(i) + '" stroke="#FFFFFF" stroke-width="2" style="transition: fill 180ms ease"></circle>' +
        '<text x="' + p.x + '" y="228" text-anchor="middle" font-family="Funnel Sans, sans-serif" font-weight="600" font-size="10" fill="#52636B">' + p.mes + '</text>';
    };
    var kv = function (k, v, mono) { return '<div class="kv"><span>' + k + '</span><span' + (mono ? ' style="font-family: var(--f-ui)"' : '') + '>' + v + '</span></div>'; };

    return '' +
'<div class="screen">' +
  topoVoltar('#/historico') +
  '<div style="padding: 6px 24px 0; display: flex; flex-direction: column; gap: 4px">' +
    '<span class="lbl">EXAME LABORATORIAL · TRATAMENTO ATUAL</span>' +
    '<h1 style="margin: 0; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 36px; line-height: 1.05">TSH</h1>' +
    '<span style="font-size: 14px; color: #52636B">Hormônio estimulante da tireoide</span>' +
  '</div>' +
  '<div style="padding: 20px 24px 0; display: flex; gap: 20px; align-items: flex-end" aria-live="polite">' +
    '<span style="display: flex; flex-direction: column"><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 64px; line-height: 0.95; color: #0E4D5A">' + cur.v + '</span><span style="font-family: var(--f-ui); font-size: 12px; color: #52636B">mUI/L · ' + cur.mes.toLowerCase() + '/26</span></span>' +
    '<span style="display: flex; flex-direction: column; gap: 2px; padding-bottom: 4px; border-left: 1px solid #D7DFDE; padding-left: 16px"><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 24px; line-height: 1">−4,0</span><span style="font-size: 12px; color: #52636B">desde março</span></span>' +
  '</div>' +
  '<div style="padding: 20px 24px 0">' +
    '<div style="background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 20px; padding: 16px 12px 12px; display: flex; flex-direction: column; gap: 8px">' +
      '<svg width="100%" viewBox="0 0 342 236" role="img" aria-label="Gráfico da evolução do TSH: março 6,8; junho 4,9; setembro 3,6; novembro 2,8">' +
        '<rect x="0" y="120" width="342" height="90" fill="#0E4D5A" opacity="0.08"></rect>' +
        '<text x="6" y="203" text-anchor="start" font-family="Funnel Sans, sans-serif" font-weight="600" font-size="9" fill="#52636B">FAIXA DO LAUDO 0,4–4,0</text>' +
        '<line x1="0" y1="210" x2="342" y2="210" stroke="#D7DFDE" stroke-width="1"></line>' +
        '<polyline points="30,50 130,97 230,130 316,150" fill="none" stroke="#0E4D5A" stroke-width="1.75"></polyline>' +
        cada(d, ponto) +
      '</svg>' +
      '<div style="display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px" role="group" aria-label="Escolher medição">' +
        cada(d, function (p, i) {
          var on = i === u.sel;
          return '<button type="button" data-act="pontoExame" data-arg="' + i + '" aria-pressed="' + on + '" aria-label="' + p.longo.toLowerCase() + ': ' + p.v + ' mUI/L" style="border-radius: 999px; padding: 9px 0; font-family: var(--f-ui); font-size: 11px; transition: background-color 180ms ease; ' + (on ? 'background: #13232A; color: #FFFFFF; border: 1px solid #13232A' : 'background: #FFFFFF; color: #13232A; border: 1px solid #D7DFDE') + '">' + p.mes + '</button>';
        }) +
      '</div>' +
    '</div>' +
  '</div>' +

  '<div style="padding: 22px 24px 0; display: flex; flex-direction: column">' +
    '<div class="sec" style="padding: 12px 0 4px"><span class="lbl">RESULTADO DE ' + cur.longo + '</span></div>' +
    kv('Valor', cur.v + ' mUI/L', true) +
    kv('Laboratório', 'Laboratório Horizonte') +
    kv('Pedido por', 'Dra. Helena Prado') +
    kv('Origem', 'Laudo em PDF · revisado por você') +
    '<a href="#laudo" data-toast="Em breve" style="margin-top: 14px; display: flex; justify-content: space-between; align-items: center; background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 14px; padding: 14px; text-decoration: none; color: #13232A"><span style="display: flex; flex-direction: column; gap: 2px"><span style="font-weight: 600; font-size: 14px">Abrir laudo original</span><span style="font-size: 12px; color: #52636B">laudo_tsh_' + cur.arq + '.pdf</span></span><span style="font-size: 20px" aria-hidden="true">›</span></a>' +
  '</div>' +

  '<div style="padding: 22px 24px 0; display: flex; flex-direction: column; gap: 10px">' +
    '<div class="sec"><span class="lbl">LIGADO A</span></div>' +
    '<div style="display: flex; flex-wrap: wrap; gap: 8px">' +
      '<a href="#/consulta" style="font-size: 13px; border: 1px solid #D7DFDE; background: #FFFFFF; border-radius: 999px; padding: 8px 12px; text-decoration: none; color: #13232A">Endocrinologia · 18/12</a>' +
      '<span style="font-size: 13px; border: 1px solid #D7DFDE; background: #FFFFFF; border-radius: 999px; padding: 8px 12px">Hipotireoidismo</span>' +
      '<span style="font-size: 13px; border: 1px dashed #8F5C00; color: #8F5C00; border-radius: 999px; padding: 8px 12px">Próxima coleta até fev/2027</span>' +
    '</div>' +
  '</div>' +

  '<div style="margin-top: auto; padding: 20px 24px 24px">' +
    '<div style="border-top: 1px solid #D7DFDE; padding-top: 14px; font-size: 12px; line-height: 1.55; color: #52636B">O Open Health mostra seus resultados e a faixa que veio no laudo, mas não interpreta se estão bons ou ruins. Quem avalia é o seu médico. <a href="#/acompanhante" data-act="abrirAcompanhante" data-arg="antes" style="font-weight: 600">Montar perguntas sobre este exame</a></div>' +
  '</div>' +
'</div>';
  };
  ACOES.pontoExame = function (i) { mudarUI('/exame', function (u) { u.sel = Number(i); }); };

  /* ---------------------------- 10 · Perfil ------------------------------ */
  TELAS.perfil = function () {
    var vazio = S.seed === 'vazio';
    // Conta nova: só o nome é conhecido; o resto fica "Não informado" até a pessoa preencher
    var cn = S.carteiraNova || {};
    var p = vazio
      ? { nome: nomeConta(), idade: '', nascimento: '', peso: '—', altura: '—', sangue: cn.sang || '—', email: 'Não informado', telefone: 'Não informado', endereco: 'Não informado', contato: null }
      : D.paciente;
    var nCarteira = vazio
      ? ['al', 'med', 'sang', 'cont'].filter(function (k) { return cn[k]; }).length
      : D.carteira.filter(function (d) { return S.carteira.on[d.k]; }).length;
    var naoInf = '<span style="font-size: 14px; color: #52636B; font-style: italic">Não informado</span>';
    var ativo = S.vinculo === 'ativo';
    var linha = function (k, v) { return '<div style="padding: 12px 0; border-bottom: 1px solid #D7DFDE; display: flex; justify-content: space-between; gap: 12px; font-size: 14px"><span style="color: #52636B">' + k + '</span>' + v + '</div>'; };
    var alergia = function (t) { return '<span style="font-size: 14px; background: #FDECEA; color: #BE3329; border: 1px solid #F3C5C0; border-radius: 999px; padding: 6px 12px; font-weight: 500">' + t + '</span>'; };

    return '' +
'<div class="screen">' +
  '<div style="background: #0E4D5A; color: #FFFFFF; padding: 18px 24px 28px; display: flex; flex-direction: column; gap: 18px">' +
    '<div style="display: flex; justify-content: space-between; align-items: center">' +
      '<span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; color: #C9D8DA">PERFIL</span>' +
    '</div>' +
    '<div style="display: flex; gap: 18px; align-items: center">' +
      '<span style="position: relative; flex-shrink: 0">' +
        '<span style="width: 84px; height: 84px; border-radius: 999px; background: #F6F7F4; color: #0E4D5A; display: flex; align-items: center; justify-content: center; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 34px" aria-hidden="true">' + esc(iniciaisConta()) + '</span>' +
        '<button type="button" data-act="trocarFoto" aria-label="Trocar foto" style="position: absolute; right: -4px; bottom: -4px; width: 36px; height: 36px; border-radius: 999px; border: 2px solid #0E4D5A; background: #F26A4B; display: flex; align-items: center; justify-content: center">' + ICO.camera(16) + '</button>' +
      '</span>' +
      '<span style="display: flex; flex-direction: column; gap: 4px">' +
        '<h1 style="margin: 0; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 30px; line-height: 1.05">' + esc(p.nome) + '</h1>' +
        '<span style="font-size: 14px; color: #C9D8DA">' + (vazio ? 'Complete seu perfil quando quiser' : p.idade + ' · nasc. ' + p.nascimento) + '</span>' +
      '</span>' +
    '</div>' +
    '<div style="display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); border-top: 1px solid rgba(255,255,255,0.22); padding-top: 14px">' +
      '<span style="display: flex; flex-direction: column; gap: 2px"><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 24px; line-height: 1">' + p.peso + '</span><span style="font-size: 12px; color: #C9D8DA">peso · nov</span></span>' +
      '<span style="display: flex; flex-direction: column; gap: 2px; border-left: 1px solid rgba(255,255,255,0.22); padding-left: 12px"><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 24px; line-height: 1">' + p.altura + '</span><span style="font-size: 12px; color: #C9D8DA">altura</span></span>' +
      '<span style="display: flex; flex-direction: column; gap: 2px; border-left: 1px solid rgba(255,255,255,0.22); padding-left: 12px"><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 24px; line-height: 1">' + p.sangue + '</span><span style="font-size: 12px; color: #C9D8DA">tipo sanguíneo</span></span>' +
    '</div>' +
  '</div>' +

  (vazio
    ? '<div style="padding: 24px 24px 0; display: flex; flex-direction: column">' +
        '<div class="sec" style="padding: 12px 0 4px"><span class="lbl">01 · SAÚDE</span></div>' +
        cada([['Condições e patologias', ''], ['Alergias', cn.al], ['Medicamentos de uso contínuo', cn.med], ['Cirurgias', '']], function (l) {
          return '<div style="padding: 12px 0; border-bottom: 1px solid #D7DFDE; display: flex; justify-content: space-between; gap: 12px; align-items: baseline"><span style="font-size: 12px; color: #52636B">' + l[0] + '</span>' + (l[1] ? '<span style="font-size: 14px; font-weight: 500; text-align: right">' + esc(l[1]) + '</span>' : naoInf) + '</div>';
        }) +
      '</div>'
    : '<div style="padding: 24px 24px 0; display: flex; flex-direction: column">' +
        '<div class="sec" style="padding: 12px 0 4px; display: flex; justify-content: space-between"><span class="lbl">01 · SAÚDE</span><a href="#editar" data-toast="Em breve" style="font-size: 13px; font-weight: 600; text-decoration: none">Editar<span class="sr-only"> dados de saúde</span></a></div>' +
        '<div style="padding: 12px 0; border-bottom: 1px solid #D7DFDE; display: flex; flex-direction: column; gap: 8px"><span style="font-size: 12px; color: #52636B">Condições e patologias</span><span style="display: flex; flex-wrap: wrap; gap: 6px"><span style="font-size: 14px; background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 999px; padding: 6px 12px">Hipotireoidismo <span style="display: inline-block; width: 6px; height: 6px; border-radius: 999px; background: #F26A4B; margin-left: 4px; vertical-align: middle" aria-hidden="true"></span><span class="sr-only">(tratamento atual)</span></span></span></div>' +
        '<div style="padding: 12px 0; border-bottom: 1px solid #D7DFDE; display: flex; flex-direction: column; gap: 8px"><span style="font-size: 12px; color: #52636B">Alergias</span><span style="display: flex; flex-wrap: wrap; gap: 6px">' + alergia('Dipirona') + alergia('Camarão') + '</span></div>' +
        '<div style="padding: 12px 0; border-bottom: 1px solid #D7DFDE; display: flex; flex-direction: column; gap: 4px"><span style="font-size: 12px; color: #52636B">Medicamentos de uso contínuo</span><span style="font-size: 15px; font-weight: 500">Levotiroxina 75 mcg · 1x ao dia</span><span style="font-size: 12px; color: #52636B">Da receita de 18/12 · Dra. Helena Prado</span></div>' +
        '<div style="padding: 12px 0; border-bottom: 1px solid #D7DFDE; display: flex; justify-content: space-between; gap: 12px; align-items: baseline"><span style="font-size: 12px; color: #52636B">Cirurgias</span><span style="font-size: 14px; color: #52636B; font-style: italic">Não informado</span></div>' +
      '</div>') +

  '<div style="padding: 24px 24px 0; display: flex; flex-direction: column">' +
    '<div class="sec" style="padding: 12px 0 4px"><span class="lbl">02 · CADASTRO</span></div>' +
    (vazio
      ? linha('E-mail', naoInf) + linha('Telefone', naoInf) + linha('Endereço', naoInf) + linha('Contato de emergência', cn.cont ? '<span style="font-weight: 500; text-align: right">' + esc(cn.cont) + '</span>' : naoInf)
      : linha('E-mail', '<span style="font-weight: 500; text-align: right">' + p.email + '</span>') +
        linha('Telefone', '<span style="font-weight: 500; text-align: right">' + p.telefone + '</span>') +
        linha('Endereço', '<span style="font-weight: 500; text-align: right">' + p.endereco + '</span>') +
        linha('Contato de emergência', '<span style="display: flex; flex-direction: column; gap: 2px; text-align: right"><span style="font-weight: 500">' + p.contato.nome + ' · ' + p.contato.relacao + '</span><span style="font-weight: 500">' + p.contato.telefone + '</span></span>')) +
  '</div>' +

  '<div style="padding: 24px 24px 24px; display: flex; flex-direction: column; gap: 10px">' +
    '<div class="sec"><span class="lbl">03 · PRIVACIDADE E ACESSOS</span></div>' +
    '<a href="#/emergencia" style="display: flex; gap: 12px; align-items: center; background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 14px; padding: 14px; text-decoration: none; color: #13232A"><span style="display: flex; flex-direction: column; gap: 2px; flex-grow: 1"><span style="font-weight: 600; font-size: 15px">Carteira de emergência</span>' +
      (vazio && !S.carteiraNova
        ? '<span style="font-size: 13px; color: #8F5C00">Ainda não montada</span>'
        : S.carteira.ativa
        ? '<span style="font-size: 13px; color: #1E7A4C">Ativa · ' + nCarteira + (nCarteira === 1 ? ' informação' : ' informações') + '</span>'
        : '<span style="font-size: 13px; color: #52636B">Desativada</span>') +
    '</span><span style="font-size: 20px" aria-hidden="true">›</span></a>' +
    '<div style="display: flex; gap: 12px; align-items: center; background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 14px; padding: 14px"><span style="flex-shrink: 0; color: #0E4D5A">' + ICO.cadeado + '</span><span style="display: flex; flex-direction: column; gap: 2px; flex-grow: 1"><span style="font-weight: 600; font-size: 15px">Saúde mental</span><span style="font-size: 13px; color: #52636B">' + (S.saudeMental && ativo ? 'Incluída no acesso da Dra. Helena' : 'Privado por padrão · só entra se você incluir') + '</span></span></div>' +
    '<a href="#/consulta" style="display: flex; gap: 12px; align-items: center; background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 14px; padding: 14px; text-decoration: none; color: #13232A"><span style="display: flex; flex-direction: column; gap: 2px; flex-grow: 1"><span style="font-weight: 600; font-size: 15px">Profissionais com acesso</span><span style="font-size: 13px; color: #52636B">' + (ativo ? '1 ativo · Dra. Helena Prado, até 19/12' : 'Nenhum acesso ativo') + '</span></span><span style="font-size: 20px" aria-hidden="true">›</span></a>' +
    '<a href="#/" style="display: flex; gap: 12px; align-items: center; background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 14px; padding: 14px; text-decoration: none; color: #13232A">' + logo({ tema: 'claro', simbolo: 24 }) + '<span style="display: flex; flex-direction: column; gap: 2px; flex-grow: 1"><span style="font-weight: 600; font-size: 15px">Site do Open Health</span><span style="font-size: 13px; color: #52636B">Como funciona, recursos e privacidade</span></span><span style="font-size: 20px" aria-hidden="true">›</span></a>' +
    '<a href="#/" style="text-align: center; padding: 14px; font-size: 14px; font-weight: 500; color: #BE3329; text-decoration: none">Sair da conta</a>' +
  '</div>' +
  tabbar('/perfil') +
'</div>';
  };
  ACOES.trocarFoto = function () { toast('Em breve'); };

  /* ------------------- 15 · Carteira de emergência + SOS ----------------- */
  /** Botão SOS e seus estados (confirmação, alerta ativo). ct = contato de emergência */
  function sosBloco(u, ct) {
    var sos;
    if (u.sos === 'confirm') {
      sos = '<div class="revela" role="alertdialog" aria-labelledby="sos-titulo" aria-describedby="sos-desc" style="background: #FDECEA; border: 1px solid #BE3329; border-radius: 20px; padding: 18px; display: flex; flex-direction: column; gap: 12px">' +
        '<span id="sos-titulo" style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 24px; line-height: 1.1">Chamar ajuda agora?</span>' +
        '<span id="sos-desc" style="font-size: 14px; line-height: 1.5">Vamos ligar para o SAMU 192 e compartilhar sua localização em tempo real com ' + esc(ct.nome) + '.</span>' +
                '<div style="display: flex; gap: 8px">' +
          '<button type="button" data-act="sos" data-arg="ativo" style="flex: 1; border: none; background: #BE3329; color: #FFFFFF; border-radius: 999px; padding: 14px; font-family: inherit; font-size: 15px; font-weight: 600">Sim, chamar</button>' +
          '<button type="button" data-act="sos" data-arg="idle" style="flex: 1; border: 1px solid #7D8E92; background: #FFFFFF; color: #13232A; border-radius: 999px; padding: 14px; font-family: inherit; font-size: 15px; font-weight: 500">Cancelar</button>' +
        '</div>' +
      '</div>';
    } else if (u.sos === 'ativo') {
      sos = '<div class="revela" role="alert" style="background: #BE3329; color: #FFFFFF; border-radius: 20px; padding: 18px; display: flex; flex-direction: column; gap: 14px">' +
        '<span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; color: #FDECEA">ALERTA ATIVO</span>' +
        '<span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 26px; line-height: 1.05">Ajuda a caminho.</span>' +
        '<div style="display: flex; flex-direction: column; border-top: 1px solid rgba(255,255,255,0.3)">' +
          '<div style="display: flex; flex-direction: column; gap: 2px; padding: 10px 0; border-bottom: 1px solid rgba(255,255,255,0.2)"><span style="font-weight: 600; font-size: 15px">Ligando para o SAMU 192</span><span style="font-size: 13px; color: #FDECEA">Seus dados do cartão ficam abertos na tela</span></div>' +
          '<div style="display: flex; flex-direction: column; gap: 2px; padding: 10px 0; border-bottom: 1px solid rgba(255,255,255,0.2)"><span style="font-weight: 600; font-size: 15px">Localização em tempo real com ' + esc(ct.curto) + '</span><span style="font-size: 13px; color: #FDECEA">' + esc(ct.nome) + (ct.tel ? ' · ' + esc(ct.tel) : '') + ' · por SMS e no app</span></div>' +
        '</div>' +
        '<button type="button" data-act="sos" data-arg="idle" style="border: none; background: #FFFFFF; color: #BE3329; border-radius: 999px; padding: 14px; font-family: inherit; font-size: 15px; font-weight: 600">Estou bem, encerrar alerta</button>' +
        '<span style="font-size: 13px; line-height: 1.45; color: #FDECEA">Se a ligação não completar, ligue 192 de qualquer telefone.</span>' +
      '</div>';
    } else {
      sos = '<button type="button" data-act="sos" data-arg="confirm" style="display: flex; align-items: center; gap: 14px; width: 100%; border: none; background: #BE3329; color: #FFFFFF; border-radius: 20px; padding: 18px; font-family: inherit; text-align: left">' +
        '<span style="flex-shrink: 0; width: 56px; height: 56px; border-radius: 999px; background: #FFFFFF; color: #BE3329; display: flex; align-items: center; justify-content: center; font-family: var(--f-ui); font-weight: 500; font-size: 15px; letter-spacing: 0.06em" aria-hidden="true">SOS</span>' +
        '<span style="display: flex; flex-direction: column; gap: 3px"><span style="font-weight: 600; font-size: 18px">Pedir ajuda agora</span><span style="font-size: 13px; line-height: 1.4; color: #FDECEA">Chama uma ambulância e envia sua localização em tempo real ' + esc(ct.ao) + '</span></span>' +
      '</button>';
    }

    return sos;
  }

  TELAS.carteira = function () {
    if (S.seed === 'vazio') return carteiraNova();
    var u = ui('/emergencia', { sos: 'idle' });
    var cart = S.carteira;
    var vis = D.carteira.filter(function (d) { return cart.on[d.k]; });

    var sos = sosBloco(u, { nome: 'João Duarte', curto: 'João', ao: 'ao João', tel: '(11) 90000-0000' });

    return '' +
'<div class="screen">' +
  topoVoltar('#/painel') +
  '<div style="padding: 4px 24px 0; display: flex; flex-direction: column; gap: 6px">' +
    '<span class="lbl">CARTEIRA DE EMERGÊNCIA</span>' +
    '<h1 style="margin: 0; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 32px; line-height: 1.05">O essencial, para quando você não puder falar.</h1>' +
  '</div>' +
  '<div style="padding: 18px 24px 0; display: flex; flex-direction: column">' + sos + '</div>' +

  '<div style="padding: 20px 24px 0">' +
    '<div style="background: #0E4D5A; color: #FFFFFF; border-radius: 22px; padding: 20px; display: flex; flex-direction: column; gap: 16px; position: relative; transition: opacity 180ms ease; ' + (cart.ativa ? '' : 'opacity: 0.45') + '" aria-label="Prévia do cartão de emergência">' +
      '<div style="display: flex; justify-content: space-between; align-items: center">' +
        '<span style="display: flex; align-items: center; gap: 8px">' + logo({ tema: 'escuro', simbolo: 22 }) + '<span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em">EMERGÊNCIA</span></span>' +
        '<span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; color: #C9D8DA">' + (cart.ativa ? 'ATIVA' : 'DESATIVADA') + '</span>' +
      '</div>' +
      '<div style="display: flex; justify-content: space-between; gap: 14px; align-items: flex-end">' +
        '<span style="display: flex; flex-direction: column; gap: 2px"><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 26px; line-height: 1.05">Marina Duarte</span><span style="font-size: 12px; color: #C9D8DA">38 anos</span></span>' +
        '<span style="flex-shrink: 0; width: 72px; height: 72px; background: #FFFFFF; border-radius: 8px; padding: 6px; display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 2px" role="img" aria-label="QR code de acesso rápido">' +
          cada(D.qrCarteira.split(''), function (b) { return '<span style="background: ' + (b === '1' ? '#13232A' : 'transparent') + '"></span>'; }) +
        '</span>' +
      '</div>' +
      '<div style="display: flex; flex-direction: column; border-top: 1px solid rgba(255,255,255,0.22)">' +
        (vis.length
          ? cada(vis, function (v) {
              return '<div style="display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid rgba(255,255,255,0.12); font-size: 13px"><span style="color: #C9D8DA">' + v.label + '</span><span style="font-weight: 600; text-align: right">' + v.valor.split(' · ')[0] + '</span></div>';
            })
          : '<div style="padding: 10px 0; font-size: 13px; color: #C9D8DA">Nenhuma informação ligada.</div>') +
      '</div>' +
    '</div>' +
  '</div>' +

  '<div style="padding: 24px 24px 0; display: flex; flex-direction: column">' +
    '<div class="sec" style="padding: 12px 0 4px; display: flex; justify-content: space-between"><span class="lbl">O QUE APARECE NO CARTÃO</span><span style="font-size: 12px; color: #52636B" aria-live="polite">' + vis.length + ' de ' + D.carteira.length + ' ligadas</span></div>' +
    cada(D.carteira, function (d) {
      var on = !!cart.on[d.k];
      return '<div style="display: flex; gap: 12px; align-items: center; padding: 12px 0; border-bottom: 1px solid #D7DFDE">' +
        '<span style="flex-grow: 1; display: flex; flex-direction: column; gap: 2px"><span style="font-weight: 600; font-size: 15px">' + d.label + '</span><span style="font-size: 13px">' + d.valor + '</span><span style="font-family: var(--f-ui); font-size: 10px; color: #52636B">' + d.origem + '</span></span>' +
        '<button type="button" class="switch" data-act="itemCarteira" data-arg="' + d.k + '" aria-pressed="' + on + '" aria-label="Mostrar ' + d.label + ' no cartão"><span></span></button>' +
      '</div>';
    }) +
  '</div>' +

  '<div style="padding: 20px 24px 0; display: flex; flex-direction: column; gap: 12px">' +
    '<span style="font-size: 13px; line-height: 1.5; color: #52636B">Quem ler o QR vê só o que está ligado acima, nunca o seu histórico completo. O cartão não garante atendimento e não substitui avaliação profissional.</span>' +
    '<button type="button" data-act="ativarCarteira" style="border-radius: 999px; padding: 14px; font-family: inherit; font-size: 15px; font-weight: 600; ' + (cart.ativa ? 'background: #FFFFFF; color: #BE3329; border: 1px solid #BE3329' : 'background: #0E4D5A; color: #FFFFFF; border: 1px solid #0E4D5A') + '">' + (cart.ativa ? 'Desativar carteira' : 'Ativar carteira') + '</button>' +
  '</div>' +

  '<div style="margin-top: auto; padding: 20px 24px 24px; font-size: 12px; color: #BE3329; font-weight: 600">Em emergência, ligue 192.</div>' +
'</div>';
  };
  ACOES.sos = function (arg) {
    var antes = ui('/emergencia', { sos: 'idle' }).sos;
    mudarUI('/emergencia', function (u) { u.sos = arg; });
    // foco no primeiro botão do novo estado (confirmação ou alerta)
    var alvo = arg === 'idle' ? viewEl.querySelector('[data-act="sos"][data-arg="confirm"]') : viewEl.querySelector('[data-act="sos"]');
    if (alvo) alvo.focus();
    if (arg === 'ativo') toast('Alerta ativo');
    if (arg === 'idle' && antes === 'ativo') toast('Alerta encerrado');
  };
  ACOES.itemCarteira = function (k) { mudar(function (s) { s.carteira.on[k] = !s.carteira.on[k]; }); toast('Salvo'); };
  ACOES.ativarCarteira = function () {
    mudar(function (s) { s.carteira.ativa = !s.carteira.ativa; });
    toast(S.carteira.ativa ? 'Carteira ativada' : 'Carteira desativada');
  };


  /* ------------------------ 17 · Primeiros passos (R1.9) ------------------ */
  var PASSOS = [
    { k: 'carteira', titulo: 'Monte sua carteira de emergência', texto: 'Alergias, remédios de uso contínuo e um contato. É o que importa se você não puder falar.', acao: 'Montar carteira', href: '#/emergencia', act: '', ver: '#/emergencia' },
    { k: 'documento', titulo: 'Adicione o primeiro documento', texto: 'Uma foto da última receita ou pedido de exame. A gente sugere os dados, você confere.', acao: 'Adicionar documento', href: '#/consulta/nova', act: 'novaConsulta', arg: 'foto', ver: '#/consulta' },
    { k: 'checkup', titulo: 'Pré-agende um check-up', texto: 'Escolha uma data para a próxima consulta de rotina. O Open Health te lembra.', acao: 'Pré-agendar', href: '#/consulta/nova', act: 'preCheckup', ver: '#/painel' }
  ];
  function barraProgresso(n, escuro) {
    return '<div style="display: flex; flex-direction: column; gap: 8px">' +
      '<div role="progressbar" aria-label="Primeiros passos" aria-valuemin="0" aria-valuemax="3" aria-valuenow="' + n + '" aria-valuetext="' + n + ' de 3 concluídos" style="height: 8px; border-radius: 999px; background: ' + (escuro ? 'rgba(255,255,255,0.18)' : '#E3EAE9') + '; overflow: hidden"><span style="display: block; height: 100%; width: ' + Math.round(n / 3 * 100) + '%; background: ' + (n === 3 ? '#1E7A4C' : '#F26A4B') + '; border-radius: 999px; transition: width 300ms ease"></span></div>' +
    '</div>';
  }
  /** Card resumido no painel vazio, enquanto os passos não terminam */
  function cardPassos() {
    var n = passosFeitos();
    var prox = PASSOS.filter(function (p) { return !S.passos[p.k]; })[0];
    return '<a href="#/primeiros-passos" style="display: flex; flex-direction: column; gap: 12px; background: #0E4D5A; color: #FFFFFF; border-radius: 20px; padding: 18px; text-decoration: none; margin-bottom: 14px">' +
      '<span style="display: flex; justify-content: space-between; align-items: baseline; gap: 10px"><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 22px; line-height: 1.1">3 passos para começar</span><span style="font-size: 13px; font-weight: 600; color: #C9D8DA; white-space: nowrap">' + n + ' de 3</span></span>' +
      barraProgresso(n, true) +
      '<span style="display: flex; justify-content: space-between; gap: 10px; font-size: 14px"><span style="color: #C9D8DA">Próximo: ' + prox.titulo.toLowerCase().replace(/^\S+/, function (w) { return w.charAt(0).toUpperCase() + w.slice(1); }) + '</span><span aria-hidden="true" style="font-size: 20px; line-height: 1">›</span></span>' +
    '</a>';
  }
  TELAS.primeirosPassos = function () {
    var n = passosFeitos();
    var pronto = n === 3;
    return '' +
'<div class="screen">' +
  '<div style="padding: 22px 24px 0; display: flex; flex-direction: column; gap: 18px">' +
    topoPainel(true) +
    '<div style="display: flex; flex-direction: column; gap: 6px">' +
      '<span class="lbl">PRIMEIROS PASSOS</span>' +
      '<h1 style="margin: 0; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 34px; line-height: 1.05">Boas-vindas, ' + esc(primeiroNome()) + '.</h1>' +
      '<p style="margin: 0; font-size: 16px; line-height: 1.5; color: #52636B">3 passos para começar o seu caderno de saúde.</p>' +
    '</div>' +
    '<div style="display: flex; flex-direction: column; gap: 8px">' +
      '<span aria-live="polite" style="display: flex; justify-content: space-between; font-size: 14px"><b>' + n + ' de 3 concluídos</b><span style="color: #52636B">' + (pronto ? 'Tudo pronto' : 'Leva uns 3 minutos') + '</span></span>' +
      barraProgresso(n) +
    '</div>' +
  '</div>' +
  '<ol style="list-style: none; margin: 0; padding: 22px 24px 0; display: flex; flex-direction: column; gap: 12px">' +
    cada(PASSOS, function (p, i) {
      var feito = !!S.passos[p.k];
      return '<li style="background: #FFFFFF; border: 1px solid ' + (feito ? '#D7DFDE' : '#13232A') + '; border-radius: 18px; padding: 16px; display: flex; gap: 14px; align-items: flex-start">' +
        '<span aria-hidden="true" style="flex-shrink: 0; width: 36px; height: 36px; border-radius: 999px; display: flex; align-items: center; justify-content: center; font-weight: 600; font-size: 15px; ' + (feito ? 'background: #E3F0E9; color: #1E7A4C' : 'border: 2px solid #0E4D5A; color: #13232A') + '">' + (feito ? '✓' : (i + 1)) + '</span>' +
        '<span style="flex-grow: 1; display: flex; flex-direction: column; gap: 6px">' +
          '<span style="font-weight: 600; font-size: 16px' + (feito ? '; color: #52636B' : '') + '">' + p.titulo + (feito ? '<span class="sr-only"> (concluído)</span>' : '') + '</span>' +
          (feito
            ? '<span style="font-size: 13px; color: #1E7A4C; font-weight: 500">Concluído · <a href="' + p.ver + '" style="color: #0E4D5A">ver</a></span>'
            : '<span style="font-size: 14px; line-height: 1.45; color: #52636B">' + p.texto + '</span>' +
              '<a href="' + p.href + '"' + (p.act ? ' data-act="' + p.act + '" data-arg="' + (p.arg || '') + '"' : '') + ' class="btn-primario" style="font-size: 15px; padding: 12px; margin-top: 4px">' + p.acao + '</a>') +
        '</span>' +
      '</li>';
    }) +
  '</ol>' +
  (pronto
    ? '<div class="revela" role="status" style="margin: 18px 24px 0; background: #E3F0E9; border-radius: 18px; padding: 18px; display: flex; flex-direction: column; gap: 10px">' +
        '<span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 24px; line-height: 1.1; color: #13232A">Tudo pronto, ' + esc(primeiroNome()) + '.</span>' +
        '<span style="font-size: 14px; line-height: 1.5">Seu caderno de saúde começou. A cada consulta, é só tirar uma foto da receita.</span>' +
        '<a href="#/painel" class="btn-primario" style="font-size: 15px; padding: 13px">Ir para o painel</a>' +
      '</div>'
    : '<div style="padding: 16px 24px 0; text-align: center"><a href="#/painel" style="font-size: 14px; font-weight: 500; text-decoration: none">Fazer depois</a></div>') +
  '<div style="margin-top: auto; padding: 20px 24px 24px; font-size: 12px; line-height: 1.55; color: #52636B">Seus dados são seus: nada é compartilhado sem a sua escolha. O Open Health não substitui orientação profissional. Em emergência, ligue 192.</div>' +
  tabbar('/painel') +
'</div>';
  };

  /** Carteira de quem começou do zero: monta em vez de mostrar dados prontos */
  function carteiraNova() {
    var u = ui('/emergencia', { sos: 'idle' });
    var c = S.carteiraNova;
    var editando = !c || u.editar;
    var campo = 'font-family: inherit; font-size: 16px; padding: 12px; border: 1px solid #7D8E92; border-radius: 12px; background: #FFFFFF; color: #13232A';
    var rot = 'display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 500';
    var v = c || { al: '', med: '', sang: '', cont: '' };
    var ni = function (x) { return x ? esc(x) : '<span style="font-style: italic; font-weight: 400; color: #C9D8DA">Não informado</span>'; };
    var contatoNome = (c && c.cont) ? c.cont.split(/[·,(]/)[0].trim() : '';
    var corpo;
    if (editando) {
      corpo = '<form aria-label="Montar carteira de emergência" style="padding: 20px 24px 0; display: flex; flex-direction: column; gap: 14px">' +
        '<p style="margin: 0; font-size: 14px; line-height: 1.5; color: #52636B">Preencha o que souber. O que ficar em branco aparece como "Não informado", nunca como "não tenho".</p>' +
        '<label style="' + rot + '">Alergias<input type="text" data-cart="al" value="' + esc(v.al) + '" placeholder="Ex.: dipirona, camarão" style="' + campo + '"></label>' +
        '<label style="' + rot + '">Medicamentos de uso contínuo<input type="text" data-cart="med" value="' + esc(v.med) + '" placeholder="Nome e dose" style="' + campo + '"></label>' +
        '<label style="' + rot + '">Tipo sanguíneo<select data-cart="sang" style="' + campo + '">' + cada(['', 'A+', 'A−', 'B+', 'B−', 'AB+', 'AB−', 'O+', 'O−'], function (t) { return '<option value="' + t + '"' + (v.sang === t ? ' selected' : '') + '>' + (t || 'Não sei') + '</option>'; }) + '</select></label>' +
        '<label style="' + rot + '">Contato de emergência<input type="text" data-cart="cont" value="' + esc(v.cont) + '" placeholder="Nome e telefone" style="' + campo + '"></label>' +
        '<button type="button" class="btn-primario" data-act="salvarCarteira">Salvar carteira</button>' +
      '</form>';
    } else {
      corpo = '<div style="padding: 18px 24px 0; display: flex; flex-direction: column">' + sosBloco(u, { nome: contatoNome || 'seu contato de emergência', curto: contatoNome || 'seu contato', ao: contatoNome ? 'a ' + contatoNome : 'ao seu contato', tel: '' }) + '</div>' +
        '<div style="padding: 20px 24px 0">' +
          '<div style="background: #0E4D5A; color: #FFFFFF; border-radius: 22px; padding: 20px; display: flex; flex-direction: column; gap: 14px" aria-label="Prévia do cartão de emergência">' +
            '<span style="display: flex; align-items: center; gap: 8px">' + logo({ tema: 'escuro', simbolo: 22 }) + '<span style="font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em">EMERGÊNCIA</span></span>' +
            '<span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 26px; line-height: 1.05">' + esc(nomeConta()) + '</span>' +
            '<div style="display: flex; flex-direction: column; border-top: 1px solid rgba(255,255,255,0.22)">' +
              cada([['Alergias', v.al], ['Medicamento contínuo', v.med], ['Tipo sanguíneo', v.sang], ['Contato de emergência', v.cont]], function (l) {
                return '<div style="display: flex; justify-content: space-between; gap: 12px; padding: 8px 0; border-bottom: 1px solid rgba(255,255,255,0.12); font-size: 13px"><span style="color: #C9D8DA">' + l[0] + '</span><span style="font-weight: 600; text-align: right">' + ni(l[1]) + '</span></div>';
              }) +
            '</div>' +
          '</div>' +
          '<button type="button" class="btn-contorno" data-act="editarCarteira" style="margin-top: 14px">Editar carteira</button>' +
        '</div>';
    }
    return '' +
'<div class="screen">' +
  topoVoltar(S.conta && passosFeitos() < 3 ? '#/primeiros-passos' : '#/painel') +
  '<div style="padding: 4px 24px 0; display: flex; flex-direction: column; gap: 6px">' +
    '<span class="lbl">CARTEIRA DE EMERGÊNCIA</span>' +
    '<h1 style="margin: 0; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 32px; line-height: 1.05">' + (editando ? 'Monte o essencial, para quando você não puder falar.' : 'O essencial, para quando você não puder falar.') + '</h1>' +
  '</div>' +
  corpo +
  '<div style="margin-top: auto; padding: 20px 24px 24px; font-size: 12px; color: #BE3329; font-weight: 600">Em emergência, ligue 192.</div>' +
'</div>';
  }
  ACOES.salvarCarteira = function () {
    var val = {};
    ['al', 'med', 'sang', 'cont'].forEach(function (k) { var el = viewEl.querySelector('[data-cart="' + k + '"]'); val[k] = el ? el.value.trim().slice(0, 120) : ''; });
    ui('/emergencia').editar = false;
    S.carteiraNova = val;
    if (!S.passos.carteira) { concluirPasso('carteira', 'Carteira salva'); return; }
    mudar(function () {}); toast('Carteira salva');
  };
  ACOES.editarCarteira = function () { mudarUI('/emergencia', function (u) { u.editar = true; }); };

  /* ======================== Área do profissional ======================== */
  function proShell(ativo, miolo) {
    function item(rota, rotulo, icone) {
      var on = ativo === rota;
      return '<a href="#' + rota + '"' + (on ? ' aria-current="page"' : '') + ' style="display: flex; align-items: center; gap: 12px; padding: 12px 14px; border-radius: 12px; text-decoration: none; font-size: 15px; ' + (on ? 'background: rgba(255,255,255,0.12); color: #FFFFFF; font-weight: 600' : 'color: #C9D8DA') + '">' + icone + rotulo + '</a>';
    }
    return '' +
'<div class="pro-root" style="background: #F6F7F4; color: #13232A; font-family: var(--f-ui); display: flex; flex-wrap: wrap">' +
  '<nav class="pro-nav" aria-label="Área do profissional" style="flex: 1 1 240px; max-width: 280px; background: #0E4D5A; color: #FFFFFF; padding: 28px 20px; display: flex; flex-direction: column; gap: 28px">' +
    '<a href="#/pro" style="display: flex; align-items: center; padding: 0 6px; text-decoration: none">' + logo({ tema: 'escuro', simbolo: 32, nome: 22, rotulo: 'Painel do profissional' }) + '</a>' +
    '<span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; color: #C9D8DA; padding: 0 6px">ÁREA DO PROFISSIONAL</span>' +
    '<div class="pro-nav-links" style="display: flex; flex-direction: column; gap: 4px">' +
      item('/pro', 'Agenda e painel', ICO.proInicio) +
      item('/pro/consulta', 'Consultas', ICO.proDoc) +
      item('/pro/financeiro', 'Financeiro', ICO.proBarras) +
      item('/pro/perfil', 'Meu perfil', ICO.proPessoa) +
    '</div>' +
    '<div style="margin-top: auto; border-top: 1px solid rgba(255,255,255,0.2); padding-top: 18px; display: flex; gap: 12px; align-items: center"><span style="width: 40px; height: 40px; border-radius: 999px; background: #F6F7F4; color: #0E4D5A; display: flex; align-items: center; justify-content: center; font-weight: 600; flex-shrink: 0" aria-hidden="true">HP</span><span style="display: flex; flex-direction: column; gap: 2px; font-size: 13px"><b>Dra. Helena Prado</b><span style="color: #C9D8DA">Endocrinologia</span></span></div>' +
  '</nav>' +
  '<div class="pro-main" style="flex: 999 1 560px; min-width: 0; padding: 36px 40px 96px; display: flex; flex-direction: column; gap: 28px">' + miolo + '</div>' +
'</div>';
  }
  function proSec(txt, direita) {
    return '<div class="sec" style="display: flex; justify-content: space-between; align-items: baseline"><span class="lbl">' + txt + '</span>' + (direita || '') + '</div>';
  }
  function proKv(k, v) {
    return '<div style="display: flex; justify-content: space-between; gap: 16px; padding: 11px 0; border-bottom: 1px solid #D7DFDE; font-size: 14px"><span style="color: #52636B">' + k + '</span><span style="font-weight: 500; text-align: right">' + v + '</span></div>';
  }
  function proStat(n, rot, cor) {
    return '<div class="sec" style="display: flex; flex-direction: column; gap: 4px"><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 48px; line-height: 1' + (cor ? '; color: ' + cor : '') + '">' + n + '</span><span style="font-size: 14px; color: #52636B">' + rot + '</span></div>';
  }

  /* ---------------------- 11 · Painel do profissional -------------------- */
  TELAS.proPainel = function () {
    var g = S.agenda.g, o = S.agenda.o;
    var st = function (on) { return 'border-radius: 999px; padding: 10px 16px; font-family: inherit; font-size: 14px; font-weight: 600; transition: background-color 180ms ease; ' + (on ? 'background: #E3F0E9; color: #1E7A4C; border: 1px solid #E3F0E9' : 'background: #FFFFFF; color: #0E4D5A; border: 1px solid #0E4D5A'); };
    var chipTipo = function (t) { return '<span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; color: #52636B; border: 1px solid #D7DFDE; border-radius: 999px; padding: 5px 10px">' + t + '</span>'; };
    var chipVinculo = S.vinculo === 'ativo'
      ? '<span style="font-size: 12px; font-weight: 600; color: #0E4D5A; background: #E3EEF0; border-radius: 999px; padding: 6px 12px">histórico compartilhado</span>'
      : S.vinculo === 'revogado'
        ? '<span style="font-size: 12px; font-weight: 600; color: #52636B; background: #EEF2F1; border-radius: 999px; padding: 6px 12px">acesso revogado</span>'
        : '<span style="font-size: 12px; font-weight: 500; color: #52636B; border: 1px dashed #7D8E92; border-radius: 999px; padding: 5px 12px">aguardando vínculo</span>';
    var exames = D.examesAndamento.filter(function (e) { return !e.marina || S.vinculo === 'ativo'; });

    return proShell('/pro', '' +
  '<div style="display: flex; flex-wrap: wrap; gap: 20px; justify-content: space-between; align-items: flex-end">' +
    '<div style="display: flex; flex-direction: column; gap: 6px"><span class="lbl">' + D.hoje.curto + '</span><h1 style="margin: 0; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 44px; line-height: 1.05">Bom dia, Dra. Helena.</h1></div>' +
    '<div style="display: flex; flex-wrap: wrap; gap: 10px; align-items: center" role="group" aria-label="Sincronizar agenda">' +
      '<span style="font-size: 13px; color: #52636B">Sincronizar agenda:</span>' +
      '<button type="button" data-act="syncAgenda" data-arg="g" aria-pressed="' + g + '" style="' + st(g) + '">' + (g ? '✓ Google Agenda' : 'Google Agenda') + '</button>' +
      '<button type="button" data-act="syncAgenda" data-arg="o" aria-pressed="' + o + '" style="' + st(o) + '">' + (o ? '✓ Outlook' : 'Outlook') + '</button>' +
    '</div>' +
  '</div>' +
  '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 24px">' +
    proStat('5', 'consultas hoje') + proStat('2', 'exames para revisar', '#BE3329') + proStat('3', 'históricos compartilhados') + proStat('14', 'próximos 7 dias') +
  '</div>' +
  '<div style="display: flex; flex-wrap: wrap; gap: 40px; align-items: flex-start">' +
    '<section aria-label="Agenda de hoje" style="flex: 3 1 min(480px, 100%); min-width: 0; display: flex; flex-direction: column">' +
      proSec('01 · AGENDA DE HOJE', '<a href="#/pro/consulta" style="font-size: 14px; font-weight: 600; text-decoration: none">+ Vincular paciente</a>') +
      cada(D.agendaHoje, function (a) {
        return '<a href="#/pro/consulta" style="display: flex; flex-wrap: wrap; gap: 8px 20px; align-items: center; padding: 16px 0; border-bottom: 1px solid #D7DFDE; text-decoration: none; color: #13232A">' +
          '<span style="width: 64px; flex-shrink: 0; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 24px">' + a.hora + '</span>' +
          '<span style="flex: 1 1 160px; display: flex; flex-direction: column; gap: 3px"><span style="font-weight: 600; font-size: 16px">' + a.nome + '</span><span style="font-size: 14px; color: #52636B">' + a.motivo + '</span></span>' +
          se(a.marina, chipVinculo) + chipTipo(a.tipo) +
        '</a>';
      }) +
      '<div style="margin-top: 22px">' + proSec('02 · PRÓXIMOS DIAS') + '</div>' +
      '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 12px; margin-top: 14px">' +
        cada(D.proximosDias, function (d) {
          return '<div style="background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 14px; padding: 14px; display: flex; flex-direction: column; gap: 4px"><span style="font-family: var(--f-ui); font-size: 11px; color: #52636B">' + d.dia + '</span><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 26px">' + d.n + '</span><span style="font-size: 13px; color: #52636B">' + d.sub + '</span></div>';
        }) +
      '</div>' +
    '</section>' +
    '<section aria-label="Exames em andamento" style="flex: 2 1 min(320px, 100%); min-width: 0; display: flex; flex-direction: column">' +
      proSec('03 · EXAMES EM ANDAMENTO') +
      cada(exames, function (e) {
        return '<div style="padding: 14px 0; border-bottom: 1px solid #D7DFDE; display: flex; flex-direction: column; gap: 3px"><span style="font-weight: 600; font-size: 15px">' + e.nome + '</span><span style="font-size: 14px">' + e.exame + '</span><span style="font-size: 13px; color: ' + e.cor + '; font-weight: 500">' + e.status + '</span></div>';
      }) +
      '<span style="font-size: 13px; line-height: 1.5; color: #52636B; margin-top: 14px">Você só vê exames de pacientes que compartilharam o histórico com você, e só enquanto o acesso estiver ativo.</span>' +
    '</section>' +
  '</div>');
  };
  ACOES.syncAgenda = function (k) {
    mudar(function (s) { s.agenda[k] = !s.agenda[k]; });
    var nome = k === 'g' ? 'Google Agenda' : 'Outlook';
    toast(S.agenda[k] ? 'Sincronizado com ' + nome : nome + ' desconectado');
  };

  /* -------------------- 12 · Consulta (profissional) --------------------- */
  TELAS.proConsulta = function () {
    var u = ui('/pro/consulta', { token: D.token, erro: '' });
    var an = S.anotacao;
    var titulo = '<div style="display: flex; flex-direction: column; gap: 6px"><span class="lbl">CONSULTA · 18 DEZ 2026 · 16H</span><h1 style="margin: 0; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 44px; line-height: 1.05">Retorno · Marina Duarte</h1></div>';

    var formVinculo = '<div class="revela" style="display: flex; flex-wrap: wrap; gap: 32px; background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 24px; padding: 32px">' +
      '<div style="flex: 1 1 280px; display: flex; flex-direction: column; gap: 14px"><h2 style="margin: 0; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 30px; line-height: 1.1">Vincule a consulta ao Open Health da paciente.</h2><p style="margin: 0; font-size: 15px; line-height: 1.55; color: #52636B">Leia o QR code no celular da paciente ou digite o token que ela mostrar. Você verá só o que ela liberou, pelo tempo que ela escolheu.</p></div>' +
      '<div style="flex: 1 1 280px; display: flex; flex-direction: column; gap: 14px">' +
        '<label style="display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 500">Token da paciente<input type="text" data-input="tokenPro" data-enter="vincularPro" data-foco="token" value="' + esc(u.token) + '" autocomplete="off" spellcheck="false" aria-describedby="token-ajuda' + (u.erro ? ' token-erro' : '') + '"' + (u.erro ? ' aria-invalid="true"' : '') + ' style="font-family: var(--f-ui); font-size: 22px; letter-spacing: 0.12em; padding: 14px; border: 1px solid ' + (u.erro ? '#BE3329' : '#7D8E92') + '; border-radius: 12px; color: #0E4D5A; text-transform: uppercase"></label>' +
        '<span id="token-ajuda" style="font-size: 12px; color: #52636B">O token aparece no app da paciente, abaixo do QR code. Vale só para esta consulta.</span>' +
        se(u.erro, '<span id="token-erro" role="alert" style="font-size: 13px; color: #BE3329; font-weight: 500">' + u.erro + '</span>') +
        '<div style="display: flex; gap: 10px; flex-wrap: wrap"><button type="button" data-act="vincularPro" style="border: none; background: #0E4D5A; color: #FFFFFF; border-radius: 999px; padding: 14px 24px; font-family: inherit; font-size: 15px; font-weight: 600">Vincular</button><button type="button" data-act="vincularPro" data-arg="qr" style="border: 1px solid #0E4D5A; background: #FFFFFF; color: #0E4D5A; border-radius: 999px; padding: 13px 22px; font-family: inherit; font-size: 15px; font-weight: 600">Ler QR code</button></div>' +
      '</div></div>';

    if (S.vinculo !== 'ativo') {
      var revogado = S.vinculo === 'revogado';
      return proShell('/pro/consulta', titulo +
        (revogado
          ? '<div role="status" style="display: flex; flex-direction: column; gap: 10px; background: #EEF2F1; border: 1px solid #D7DFDE; border-radius: 24px; padding: 28px 32px">' +
              '<span class="lbl">ACESSO INDISPONÍVEL</span>' +
              '<h2 style="margin: 0; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 30px; line-height: 1.1">Acesso revogado pela paciente</h2>' +
              '<p style="margin: 0; font-size: 15px; line-height: 1.55; color: #52636B; max-width: 640px">Marina Duarte encerrou o compartilhamento. Exames, parecer, perguntas e dados desta consulta não ficam mais visíveis para você. Suas anotações já sincronizadas continuam no histórico dela.</p>' +
              (u.novoToken ? '' : '<button type="button" data-act="novoTokenPro" style="align-self: flex-start; margin-top: 6px; border: 1px solid #0E4D5A; background: #FFFFFF; color: #0E4D5A; border-radius: 999px; padding: 12px 20px; font-family: inherit; font-size: 15px; font-weight: 600">Vincular com novo token</button>') +
            '</div>' + se(u.novoToken, formVinculo)
          : formVinculo));
    }

    var perguntas = D.perguntas.filter(function (p, i) { return !!S.perguntas[i]; }).map(function (p) { return p.texto; });
    if (S.duvidaDose) perguntas.push(D.perguntaDose);
    perguntas = perguntas.concat(S.duvidas.map(esc));
    var rascunho = u.rascunho != null ? u.rascunho : an.texto;
    var alterado = an.salva && rascunho !== an.texto;

    return proShell('/pro/consulta', titulo +
  '<div class="revela" style="display: flex; flex-wrap: wrap; gap: 12px; align-items: center; background: #E3EEF0; border-radius: 14px; padding: 14px 18px; font-size: 14px; line-height: 1.5"><b style="color: #0E4D5A">Acesso concedido pela paciente até 19/12, 23h59.</b><span>Você vê esta consulta e os exames do tratamento de hipotireoidismo' + (S.saudeMental ? ', e o acompanhamento em saúde mental que ela incluiu' : '') + '. Você não pode editar o histórico.</span></div>' +
  '<div style="display: flex; flex-wrap: wrap; gap: 40px; align-items: flex-start">' +
    '<section aria-label="Compartilhado pela paciente" style="flex: 1 1 min(380px, 100%); min-width: 0; display: flex; flex-direction: column; gap: 14px">' +
      proSec('01 · COMPARTILHADO PELA PACIENTE') +
      '<div style="background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 18px; padding: 18px; display: flex; flex-direction: column; gap: 10px">' +
        '<span style="display: flex; justify-content: space-between; align-items: baseline"><b style="font-size: 16px">TSH · 4 resultados</b><span style="font-family: var(--f-ui); font-size: 11px; color: #52636B">LAB. HORIZONTE</span></span>' +
        '<span style="display: flex; gap: 18px; align-items: flex-end"><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 44px; line-height: 1; color: #0E4D5A">2,8</span><svg width="240" height="56" viewBox="0 0 240 56" aria-hidden="true" style="min-width: 0"><rect x="0" y="26" width="240" height="24" fill="#0E4D5A" opacity="0.07"></rect><polyline points="6,6 82,18 158,28 232,34" fill="none" stroke="#0E4D5A" stroke-width="1.5"></polyline><circle cx="6" cy="6" r="2.5" fill="#0E4D5A"></circle><circle cx="82" cy="18" r="2.5" fill="#0E4D5A"></circle><circle cx="158" cy="28" r="2.5" fill="#0E4D5A"></circle><circle cx="232" cy="34" r="4.5" fill="#F26A4B"></circle></svg></span>' +
        '<span style="font-family: var(--f-ui); font-size: 11px; color: #52636B">MAR 6,8 · JUN 4,9 · SET 3,6 · NOV 2,8 mUI/L</span>' +
        '<a href="#laudos" data-toast="Em breve" style="font-size: 14px; font-weight: 600; text-decoration: none">Abrir laudos de origem</a>' +
      '</div>' +
      proKv('T4 livre', '1,2 ng/dL · nov/26') +
      proKv('Medicação em uso', 'Levotiroxina 75 mcg · 1x ao dia') +
      proKv('Parecer da última consulta', 'Ganho de peso repentino, queda de cabelo e fadiga intensa') +
      '<div style="display: flex; justify-content: space-between; gap: 16px; padding: 11px 0; border-bottom: 1px solid #D7DFDE; font-size: 14px"><span style="color: #52636B">Alergias, perfil e outras consultas</span><span style="color: #52636B; font-style: italic">Não compartilhado</span></div>' +
      /* Saúde mental: só existe para o profissional se a paciente incluiu (R1.8).
         Quando não incluída, nada é exibido, nem a indicação de que existe. */
      se(S.saudeMental, '<div style="background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 18px; padding: 16px 18px; display: flex; flex-direction: column; gap: 8px">' +
        '<span class="lbl">SAÚDE MENTAL · INCLUÍDA PELA PACIENTE</span>' +
        '<span style="font-weight: 600; font-size: 15px">Psicologia · ' + D.saudeMental.profissional + '</span>' +
        '<span style="font-size: 14px; color: #52636B">' + D.saudeMental.tipo + ' · ' + D.saudeMental.frequencia.toLowerCase() + ' desde ' + D.saudeMental.desde + ' · ' +
          D.historicoConsultas.filter(function (x) { return x.privado; }).length + ' sessões registradas</span>' +
        '<span style="font-size: 13px; color: #52636B">Só datas e profissional. O conteúdo das sessões não fica no Open Health.</span>' +
      '</div>') +
      '<div style="border-left: 2px solid #F26A4B; padding: 4px 0 4px 14px; display: flex; flex-direction: column; gap: 4px">' +
        '<span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; color: #52636B">PERGUNTAS QUE A PACIENTE TROUXE · ' + perguntas.length + '</span>' +
        (perguntas.length
          ? '<ol style="margin: 0; padding-left: 20px; font-size: 14px; line-height: 1.5">' + cada(perguntas, function (t) { return '<li>' + t + '</li>'; }) + '</ol>'
          : '<span style="font-size: 14px; line-height: 1.5; color: #52636B">A paciente ainda não marcou perguntas para esta consulta.</span>') +
      '</div>' +
    '</section>' +
    '<section aria-label="Dados da consulta e anotações" style="flex: 1 1 min(380px, 100%); min-width: 0; display: flex; flex-direction: column; gap: 14px">' +
      proSec('02 · DADOS DA CONSULTA', '<a href="#editar" data-toast="Em breve" style="font-size: 14px; font-weight: 600; text-decoration: none">Editar<span class="sr-only"> dados da consulta</span></a>') +
      '<div style="display: flex; flex-direction: column">' +
        proKv('Especialidade', 'Endocrinologia') + proKv('Tipo de profissional', 'Médica') + proKv('Profissional', 'Dra. Helena Prado') +
        proKv('Registro', 'CRM 000000-SP') + proKv('Clínica', 'Clínica Aurora') + proKv('Endereço', 'Rua das Acácias, 120 · São Paulo') +
        proKv('Data', consultaAtual().dataCurta + ' · 16h') + proKv('Informações adicionais', '“Cansaço à tarde”') +
      '</div>' +
      proSec('03 · SUAS ANOTAÇÕES') +
      '<label style="display: flex; flex-direction: column; gap: 6px; font-size: 14px; font-weight: 500">Anotação para a paciente<textarea rows="4" data-input="rascunhoPro" data-foco="anotacao" style="font-family: inherit; font-size: 16px; line-height: 1.5; padding: 14px; border: 1px solid #7D8E92; border-radius: 12px; color: #13232A; resize: vertical">' + esc(rascunho) + '</textarea></label>' +
      '<div style="display: flex; gap: 14px; align-items: center; flex-wrap: wrap"><button type="button" data-act="salvarAnotacao" style="border: none; background: #0E4D5A; color: #FFFFFF; border-radius: 999px; padding: 14px 24px; font-family: inherit; font-size: 15px; font-weight: 600">Salvar e sincronizar</button>' +
        '<span id="sync-status" aria-live="polite" style="font-size: 14px; ' + (an.salva && !alterado ? 'color: #1E7A4C; font-weight: 600' : 'color: #52636B') + '">' +
          (an.salva ? (alterado ? 'Alterações ainda não sincronizadas' : '✓ Sincronizada com a paciente às ' + (an.hora || '16h41')) : 'A paciente vê a anotação no app dela') +
        '</span></div>' +
    '</section>' +
  '</div>');
  };
  ACOES.tokenPro = function (v) { var u = ui('/pro/consulta'); u.token = v; if (u.erro) { u.erro = ''; } };
  ACOES.vincularPro = function (arg) {
    var u = ui('/pro/consulta', { token: D.token, erro: '' });
    var campo = viewEl.querySelector('[data-input="tokenPro"]');
    var valor = (campo ? campo.value : u.token || '').toUpperCase().replace(/\s+/g, '');
    if (arg !== 'qr' && valor.replace(/-/g, '') !== D.token.replace(/-/g, '')) {
      u.token = campo ? campo.value : u.token;
      u.erro = valor ? 'Token não encontrado. Confira com a paciente.' : 'Digite o token que a paciente mostrar.';
      render(false);
      var c2 = viewEl.querySelector('[data-input="tokenPro"]');
      if (c2) c2.focus();
      return;
    }
    u.erro = ''; u.novoToken = false;
    mudar(function (s) { s.vinculo = 'ativo'; }, true);
    toast(arg === 'qr' ? 'QR lido · paciente vinculada' : 'Paciente vinculada');
  };
  ACOES.novoTokenPro = function () {
    mudarUI('/pro/consulta', function (u) { u.novoToken = true; u.token = D.token; u.erro = ''; });
    var c = viewEl.querySelector('[data-input="tokenPro"]');
    if (c) c.focus();
  };
  ACOES.rascunhoPro = function (v) {
    var u = ui('/pro/consulta'); u.rascunho = v;
    var st = document.getElementById('sync-status');
    if (st && S.anotacao.salva) {
      var mudou = v !== S.anotacao.texto;
      st.textContent = mudou ? 'Alterações ainda não sincronizadas' : '✓ Sincronizada com a paciente às ' + (S.anotacao.hora || '16h41');
      st.style.color = mudou ? '#52636B' : '#1E7A4C';
      st.style.fontWeight = mudou ? '400' : '700';
    }
  };
  ACOES.salvarAnotacao = function () {
    var campo = viewEl.querySelector('[data-input="rascunhoPro"]');
    var texto = (campo ? campo.value : D.anotacaoPadrao).trim();
    if (!texto) { toast('Escreva a anotação antes de salvar'); if (campo) campo.focus(); return; }
    ui('/pro/consulta').rascunho = texto;
    mudar(function (s) { s.anotacao = { texto: texto, salva: true, hora: '16h41' }; });
    toast('Sincronizado');
  };

  /* ---------------------- 13 · Perfil do profissional -------------------- */
  TELAS.proPerfil = function () {
    var agendas = [];
    if (S.agenda.g) agendas.push('Google Agenda');
    if (S.agenda.o) agendas.push('Outlook');
    var bloco = function (titulo, linhas) {
      return '<div style="display: flex; flex-direction: column">' + proSec(titulo) + linhas + '</div>';
    };
    return proShell('/pro/perfil', '' +
  '<div style="display: flex; flex-wrap: wrap; gap: 28px; align-items: center">' +
    '<span style="position: relative; flex-shrink: 0"><span style="width: 112px; height: 112px; border-radius: 999px; background: #0E4D5A; color: #FFFFFF; display: flex; align-items: center; justify-content: center; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 44px" aria-hidden="true">HP</span><button type="button" data-act="trocarFoto" aria-label="Trocar foto" style="position: absolute; right: 0; bottom: 0; width: 40px; height: 40px; border-radius: 999px; border: 3px solid #F6F7F4; background: #F26A4B; display: flex; align-items: center; justify-content: center">' + ICO.camera(18) + '</button></span>' +
    '<div style="display: flex; flex-direction: column; gap: 6px"><span class="lbl">MEU PERFIL</span><h1 style="margin: 0; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 44px; line-height: 1.05">Dra. Helena Prado</h1><span style="font-size: 16px; color: #52636B">Médica · Endocrinologia · CRM 000000-SP</span></div>' +
    '<a href="#editar" data-toast="Em breve" style="margin-left: auto; border: 1px solid #0E4D5A; border-radius: 999px; padding: 12px 22px; font-weight: 600; text-decoration: none">Editar perfil</a>' +
  '</div>' +
  '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 0 40px">' +
    bloco('01 · DADOS PROFISSIONAIS', proKv('Nome', 'Helena Prado') + proKv('Tipo de profissional', 'Médica') + proKv('Especialidade', 'Endocrinologia') + proKv('Registro', 'CRM 000000-SP')) +
    bloco('02 · CONTATO', proKv('E-mail', 'helena.prado@email.com') + proKv('Telefone', '(11) 90000-0001') +
      (agendas.length ? proKv('Agenda sincronizada', agendas.join(' · ')) : '<div style="display: flex; justify-content: space-between; gap: 16px; padding: 11px 0; border-bottom: 1px solid #D7DFDE; font-size: 14px"><span style="color: #52636B">Agenda sincronizada</span><a href="#/pro" style="font-weight: 500; text-align: right">Nenhuma · sincronizar</a></div>')) +
  '</div>' +
  proSec('03 · LOCAIS DE ATENDIMENTO', '<a href="#novo-local" data-toast="Em breve" style="font-size: 14px; font-weight: 600; text-decoration: none">+ Adicionar local</a>') +
  '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 16px">' +
    cada(D.locais, function (l) {
      return '<div style="background: #FFFFFF; border: 1px solid #D7DFDE; border-radius: 18px; padding: 18px; display: flex; flex-direction: column; gap: 6px"><span style="font-family: var(--f-ui); font-weight: 600; text-transform: uppercase; font-size: 12px; letter-spacing: 0.08em; color: #0E4D5A; background: #E3EEF0; border-radius: 999px; padding: 4px 10px; align-self: flex-start">' + l.tipo + '</span><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 22px">' + l.nome + '</span><span style="font-size: 14px; color: #52636B">' + l.end + '</span><span style="font-size: 13px">' + l.dias + '</span></div>';
    }) +
  '</div>');
  };

  /* ------------------------ 14 · Painel financeiro ----------------------- */
  TELAS.proFinanceiro = function () {
    var mono11 = 'font-family: var(--f-ui); font-size: 12px; color: #52636B';
    return proShell('/pro/financeiro', '' +
  '<div style="display: flex; flex-wrap: wrap; gap: 20px; justify-content: space-between; align-items: flex-end"><div style="display: flex; flex-direction: column; gap: 6px"><span class="lbl">PAINEL FINANCEIRO · DEZEMBRO 2026</span><h1 style="margin: 0; font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 44px; line-height: 1.05">Seu mês, sem planilha.</h1></div></div>' +
  '<div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 24px">' +
    '<div class="sec" style="display: flex; flex-direction: column; gap: 4px"><span style="font-size: 14px; color: #52636B">Faturamento do mês</span><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 48px; line-height: 1">R$ 18.720</span><span style="font-size: 13px; color: #1E7A4C; font-weight: 500">+11% vs. novembro</span></div>' +
    '<div class="sec" style="display: flex; flex-direction: column; gap: 4px"><span style="font-size: 14px; color: #52636B">A receber</span><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 48px; line-height: 1">R$ 8.350</span><span style="font-size: 13px; color: #52636B">3 fontes pagadoras</span></div>' +
    '<div class="sec" style="display: flex; flex-direction: column; gap: 4px"><span style="font-size: 14px; color: #52636B">Consultas no mês</span><span style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600; font-size: 48px; line-height: 1">52</span><span style="font-size: 13px; color: #52636B">ticket médio R$ 360</span></div>' +
  '</div>' +
  '<div style="display: flex; flex-wrap: wrap; gap: 40px; align-items: flex-start">' +
    '<section aria-label="Consultas por mês e particular × convênio" style="flex: 3 1 min(420px, 100%); min-width: 0; display: flex; flex-direction: column; gap: 18px">' +
      proSec('01 · CONSULTAS POR MÊS') +
      '<div role="img" aria-label="Consultas por mês: julho 38, agosto 41, setembro 44, outubro 40, novembro 47, dezembro 52" style="display: flex; gap: 14px; align-items: flex-end; height: 220px; border-bottom: 1px solid #D7DFDE">' +
        cada(D.consultasMes, function (m, i) {
          var ultimo = i === D.consultasMes.length - 1;
          return '<div style="flex: 1; display: flex; flex-direction: column; align-items: center; gap: 8px; justify-content: flex-end" aria-hidden="true"><span style="' + mono11 + '">' + m.n + '</span><span style="width: 100%; max-width: 56px; height: ' + m.h + 'px; background: ' + (ultimo ? '#F26A4B' : '#0E4D5A') + '; border-radius: 6px 6px 0 0"></span><span style="' + mono11 + '">' + m.mes + '</span></div>';
        }) +
      '</div>' +
      proSec('02 · PARTICULAR × CONVÊNIO') +
      '<div style="display: flex; height: 18px; border-radius: 999px; overflow: hidden" aria-hidden="true"><span style="width: 38%; background: #0E4D5A"></span><span style="width: 62%; background: #7D8E92"></span></div>' +
      '<div style="display: flex; gap: 28px; font-size: 14px; flex-wrap: wrap"><span style="display: flex; gap: 8px; align-items: center"><span style="width: 12px; height: 12px; border-radius: 3px; background: #0E4D5A" aria-hidden="true"></span><b>Particular</b> 38% · R$ 7.110</span><span style="display: flex; gap: 8px; align-items: center"><span style="width: 12px; height: 12px; border-radius: 3px; background: #7D8E92" aria-hidden="true"></span><b>Convênio</b> 62% · R$ 11.610</span></div>' +
    '</section>' +
    '<section aria-label="A receber" style="flex: 2 1 min(300px, 100%); min-width: 0; display: flex; flex-direction: column">' +
      proSec('03 · A RECEBER') +
      cada(D.aReceber, function (r) {
        return '<div style="display: flex; justify-content: space-between; gap: 16px; padding: 13px 0; border-bottom: 1px solid #D7DFDE; font-size: 14px; align-items: baseline"><span style="display: flex; flex-direction: column; gap: 2px"><b>' + r.fonte + '</b><span style="color: #52636B; font-size: 13px">' + r.tipo + '</span></span><span style="display: flex; flex-direction: column; gap: 2px; text-align: right"><span style="font-family: var(--f-ui); font-size: 15px">' + r.valor + '</span><span style="color: #52636B; font-size: 12px">' + r.ate + '</span></span></div>';
      }) +
      '<span style="font-size: 13px; line-height: 1.5; color: #52636B; margin-top: 14px">Painel de gestão, não contábil. Os valores vêm das consultas registradas na sua agenda.</span>' +
    '</section>' +
  '</div>');
  };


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
    '/crescimento':      { tela: 'crescimento', titulo: 'Curva de crescimento — Open Health',          layout: 'phone', area: 'paciente' },
    '/primeiros-passos': { tela: 'primeirosPassos', titulo: 'Primeiros passos — Open Health',          layout: 'phone', area: 'paciente' },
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
    document.body.setAttribute('data-layout', rota.layout);
    var fn = TELAS[rota.tela];
    var conteudo;
    try {
      conteudo = fn ? fn() : '';
    } catch (erro) {
      // nunca deixa a tela em branco
      if (window.console) console.error(erro);
      conteudo = '<div class="screen" style="padding: 24px"><h1 style="font-family: var(--f-titulo); letter-spacing: -0.02em; font-weight: 600">Algo saiu do roteiro.</h1><p>Use "Reiniciar" na barra de apresentação.</p></div>';
    }
    viewEl.innerHTML = conteudo;
    if (!trocouTela && (!revelarAgora || reduzMovimento)) {
      var rv = viewEl.querySelectorAll('.revela');
      for (var k = 0; k < rv.length; k++) rv[k].classList.remove('revela');
    }
    revelarAgora = false;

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
     Barra de apresentação (fixa, discreta e recolhível): atalhos para
     conduzir a apresentação. Não faz parte das telas do produto.
     ======================================================================== */
  var barraAberta = null;   // null = padrão por largura (aberta no computador, recolhida no celular)
  function montarBarra() {
    barraEl.innerHTML = '' +
      '<div class="apres-bar-inner">' +
        '<button type="button" class="apres-toggle" aria-expanded="false" aria-controls="apres-colapsavel" data-apres="toggle">' +
          '<span class="apres-ponto" aria-hidden="true"></span>Apresentação</button>' +
        '<span class="apres-colapsavel" id="apres-colapsavel">' +
          '<nav aria-label="Atalhos da apresentação" style="display: contents">' +
            '<a href="#/painel" data-area="paciente">Paciente</a>' +
            '<a href="#/pro" data-area="pro">Profissional</a>' +
            '<a href="#/" data-area="landing">Site</a>' +
          '</nav>' +
          '<span class="apres-sep" aria-hidden="true"></span>' +
          '<button type="button" class="apres-reset" aria-expanded="false" aria-controls="apres-menu" data-apres="menu">Reiniciar</button>' +
        '</span>' +
      '</div>' +
      '<div class="apres-menu" id="apres-menu" hidden>' +
        '<p>Volta todas as telas ao começo. Escolha o ponto de partida:</p>' +
        '<button type="button" data-apres="reset" data-seed="cheio"><b>Histórico preenchido</b><span>Marina com tratamento, consultas e exames</span></button>' +
        '<button type="button" data-apres="reset" data-seed="vazio"><b>Primeiro uso (vazio)</b><span>Conta nova, sem nada registrado</span></button>' +
      '</div>';
    aplicarBarra();
  }
  function aplicarBarra() {
    var aberta = barraAberta == null ? window.innerWidth >= 700 : barraAberta;
    barraEl.classList.toggle('aberta', aberta);
    var t = barraEl.querySelector('[data-apres="toggle"]');
    if (t) t.setAttribute('aria-expanded', aberta ? 'true' : 'false');
  }

  function atualizarBarra(rota) {
    var links = barraEl.querySelectorAll('a[data-area]');
    for (var i = 0; i < links.length; i++) {
      if (links[i].getAttribute('data-area') === rota.area) links[i].setAttribute('aria-current', 'true');
      else links[i].removeAttribute('aria-current');
    }
  }

  function abrirMenu(abrir) {
    var menu = document.getElementById('apres-menu');
    var btn = barraEl.querySelector('[data-apres="menu"]');
    menu.hidden = !abrir;
    btn.setAttribute('aria-expanded', abrir ? 'true' : 'false');
    if (abrir) { var p = menu.querySelector('button'); if (p) p.focus(); }
  }

  function reiniciar(seed) {
    S = estadoInicial(seed);
    persistir();
    UI = {};
    abrirMenu(false);
    if (window.innerWidth < 700) { barraAberta = false; aplicarBarra(); }
    toast(seed === 'vazio' ? 'Reiniciado · primeiro uso' : 'Reiniciado · histórico preenchido');
    ir('#/painel');
  }

  /* ========================================================================
     Eventos (delegação)
     ======================================================================== */
  function aoClicar(e) {
    // Barra de apresentação
    var apres = e.target.closest('[data-apres]');
    if (apres) {
      var tipo = apres.getAttribute('data-apres');
      if (tipo === 'toggle') {
        barraAberta = !barraEl.classList.contains('aberta');
        aplicarBarra();
        if (!barraAberta) abrirMenu(false);
      } else if (tipo === 'menu') {
        abrirMenu(document.getElementById('apres-menu').hidden);
      } else if (tipo === 'reset') {
        reiniciar(apres.getAttribute('data-seed'));
      }
      return;
    }
    // fecha o menu de reinício ao clicar fora
    var menu = document.getElementById('apres-menu');
    if (menu && !menu.hidden && !e.target.closest('#apres-bar')) abrirMenu(false);
    if (e.target.closest('#apres-bar a') && window.innerWidth < 700) { barraAberta = false; aplicarBarra(); }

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
        if (a.closest('.lp-nav.aberto')) { ui('/').menu = false; render(false); }
        if (!rolarPara(id)) toast(a.getAttribute('data-toast') || 'Em breve');
      }
    }
  }

  function aoTeclar(e) {
    if (e.key === 'Escape') {
      var menu = document.getElementById('apres-menu');
      if (menu && !menu.hidden) { abrirMenu(false); barraEl.querySelector('[data-apres="menu"]').focus(); }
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
    barraEl = document.getElementById('apres-bar');
    toastEl = document.getElementById('toast');
    montarBarra();

    document.addEventListener('click', aoClicar);
    document.addEventListener('keydown', aoTeclar);
    document.addEventListener('change', aoAlterar);
    document.addEventListener('input', aoDigitar);
    // nenhum formulário envia nada para fora do navegador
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
      if (e.key === CHAVE) { S = carregar(); render(false); toast('Sincronizado'); }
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
