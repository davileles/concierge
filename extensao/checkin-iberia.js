// Robô de check-in da Iberia — roda em www.iberia.com.
// Só age em aba aberta pelo robô (checkin-robo.js no background): pergunta ao
// background se esta aba tem um trabalho. Sem trabalho, não faz nada — o Davi
// pode usar o site da Iberia normalmente.
//
// Conferido no site real em 30/11/2026 (reserva 9ATXBV, MAD→GRU, 4 pax):
//   autocheckin-online.pt/#!/ibcose → sobrenome (#ANONYMOUS_LOGIN_INPUT_SURNAME)
//       + localizador (#ANONYMOUS_LOGIN_INPUT_PNR) → #ANONYMOUS_LOGIN_BOTON.
//       Sobrenome errado = modal "O apelido não está escrito corretamente…"
//       (só "SANZ" foi recusado; "JUNIOR SANZ" entrou) → tenta o próximo.
//   #!/ibcoac → voo (#check-ticket_N) e passageiros (#check_pas_N), já vêm
//       marcados → #IBCOAC_CHECKIN_BUTTON "Continuar".
//   modal de mercadorias perigosas → #danger-objs-conditions-objects +
//       #cki-modal-dangerous-objects-continue-flow-btn (declaração dos termos:
//       autorizado pelo Davi em 21/11/2026 marcar sempre).
// As telas seguintes (dados do passageiro/API, assento, extras, cartão) ainda
// NÃO foram vistas no site real: são tratadas por regra genérica — dado
// obrigatório vazio, cobrança ou pagamento = para e devolve o motivo; oferta
// opcional = recusa; "Continuar/Confirmar/Finalizar check-in" = avança.
(function () {
  'use strict';
  if (window.__cdvCheckinIberia) return;
  window.__cdvCheckinIberia = true;

  var job = null;
  var inicio = Date.now();
  var LIMITE_MS = 5 * 60 * 1000;
  var MAX_ACOES = 30;
  var acoes = 0;
  var acabou = false;
  var sobrenomeIdx = 0;
  var assinaturas = {};     // tela → vezes que agimos nela sem mudar

  function dormir(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  function txt(el) { return (el && (el.innerText || el.textContent || el.value) || '').replace(/\s+/g, ' ').trim(); }
  function visivel(el) {
    if (!el) return false;
    var r = el.getBoundingClientRect();
    var s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
  }
  function clicar(el) {
    if (!el) return false;
    el.scrollIntoView({ block: 'center' });
    ['pointerdown', 'mousedown', 'pointerup', 'mouseup'].forEach(function (t) {
      el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: window }));
    });
    el.click();
    acoes++;
    return true;
  }
  function marcar(caixa) {
    if (!caixa || caixa.checked) return;
    var rot = caixa.id && document.querySelector('label[for="' + caixa.id + '"]');
    clicar(rot || caixa);
    if (!caixa.checked) clicar(caixa);
  }
  // Angular (AngularJS no site da Iberia): valor + eventos para o ng-model ver
  function digitar(input, valor) {
    input.focus();
    var set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    set.call(input, valor);
    ['input', 'change', 'blur'].forEach(function (t) { input.dispatchEvent(new Event(t, { bubbles: true })); });
  }
  function $(sel) { var e = document.querySelector(sel); return visivel(e) ? e : null; }
  function modalAberto() {
    return [].slice.call(document.querySelectorAll('.modal.in, [role="dialog"], .ib-modals')).filter(visivel)[0] || null;
  }
  function botoes(raiz) {
    return [].slice.call((raiz || document).querySelectorAll('button, a.ib-button, input[type="submit"], [role="button"]'))
      .filter(function (b) { return visivel(b) && !b.disabled && b.getAttribute('aria-disabled') !== 'true'; });
  }
  function botaoPorTexto(re, raiz, evitar) {
    return botoes(raiz).filter(function (b) {
      var t = txt(b) + ' ' + (b.getAttribute('aria-label') || '');
      return re.test(t) && !(evitar && evitar.test(t));
    })[0] || null;
  }
  function textoPagina() { return document.body ? document.body.innerText : ''; }

  function fim(resultado) {
    if (acabou) return;
    acabou = true;
    chrome.runtime.sendMessage({ tipo: 'checkin-resultado', resultado: resultado });
  }
  function falha(motivo, definitivo) { fim({ ok: false, erro: motivo, definitivo: !!definitivo, url: location.hash || location.pathname }); }

  // ── leitura do BCBP (IATA Resolução 792) ──
  function lerBcbp(v) {
    v = String(v || '');
    if (!/^M[1-9]/.test(v) || v.length < 58) return null;
    var seq = String(parseInt(v.slice(52, 57), 10) || '');
    return { nome: v.slice(2, 22).trim(), pnr: v.slice(23, 30).trim(), origem: v.slice(30, 33), destino: v.slice(33, 36),
      voo: v.slice(36, 39).trim() + v.slice(39, 44).trim(), assento: v.slice(48, 52).replace(/^0+/, ''), seq: seq ? ('000' + seq).slice(-3) : '' };
  }

  // ── telas ──

  // 1. login anônimo: sobrenome + localizador
  async function telaLogin() {
    var erro = modalAberto();
    if (erro && /apelido|sobrenome|n[aã]o coincide|n[aã]o encontr/i.test(txt(erro))) {
      var ok = botaoPorTexto(/Aceitar|Fechar|OK/i, erro);
      if (ok) clicar(ok);
      sobrenomeIdx++;
      await dormir(800);
    }
    var lista = (job.sobrenomes && job.sobrenomes.length) ? job.sobrenomes : [];
    if (!lista.length) return falha('a reserva não tem nome de passageiro para o login da Iberia', true);
    if (sobrenomeIdx >= lista.length) return falha('a Iberia recusou os sobrenomes ' + lista.join(', ') + ' com o localizador ' + job.pnr, true);
    var s = $('#ANONYMOUS_LOGIN_INPUT_SURNAME'), p = $('#ANONYMOUS_LOGIN_INPUT_PNR'), b = $('#ANONYMOUS_LOGIN_BOTON');
    if (!s || !p || !b) return falha('o formulário de check-in da Iberia mudou (campos de sobrenome/localizador não encontrados)', false);
    digitar(s, lista[sobrenomeIdx]);
    digitar(p, job.pnr);
    await dormir(400);
    clicar(b);
  }

  // 2. seleção de voo e passageiros
  async function telaSelecao() {
    var t = textoPagina();
    if (!new RegExp(job.origem + '[\\s\\S]{0,40}' + job.destino).test(t) && t.indexOf(job.origem) < 0)
      return falha('a reserva aberta na Iberia não mostra o trecho ' + job.origem + '→' + job.destino, true);
    // voo certo: caixa do bloco com origem e destino
    [].slice.call(document.querySelectorAll('input[id^="check-ticket_"]')).forEach(function (c) {
      var bloco = c, n = 0;
      while (bloco && n++ < 10 && !(txt(bloco).indexOf(job.origem) >= 0 && txt(bloco).indexOf(job.destino) >= 0)) bloco = bloco.parentElement;
      if (bloco && n <= 10) marcar(c);
    });
    var pax = [].slice.call(document.querySelectorAll('input[id^="check_pas_"]'));
    pax.forEach(marcar);
    await dormir(600);
    var marcados = pax.filter(function (c) { return c.checked; }).length;
    if (/Check-?in fechado|n[aã]o dispon[ií]vel para check-?in/i.test(t) && !/Check-?in aberto/i.test(t))
      return falha('o check-in deste voo não está aberto no site da Iberia', false);
    if (job.pax && marcados < job.pax) return falha('a Iberia mostrou ' + marcados + ' passageiro(s) selecionável(is), a reserva tem ' + job.pax, true);
    var b = $('#IBCOAC_CHECKIN_BUTTON') || botaoPorTexto(/^Continuar/i);
    if (!b) return falha('botão Continuar não apareceu na seleção de passageiros', false);
    clicar(b);
  }

  // 3. modal de mercadorias perigosas / declarações
  async function modalDeclaracao(m) {
    var caixas = [].slice.call(m.querySelectorAll('input[type="checkbox"]')).filter(function (c) {
      var rot = txt(c.id && document.querySelector('label[for="' + c.id + '"]')) + ' ' + (c.getAttribute('aria-label') || '');
      // nunca marca oferta, newsletter ou compra
      return !/oferta|newsletter|publicidade|comunica|comprar|seguro/i.test(rot);
    });
    // Autorizado pelo Davi em 21/11/2026: marcar sempre a declaração dos termos.
    caixas.forEach(marcar);
    await dormir(600);
    var b = $('#cki-modal-dangerous-objects-continue-flow-btn') || botaoPorTexto(/Continuar|Aceitar|Confirmar/i, m, /cancelar|voltar/i);
    if (!b) return falha('não achei o botão para aceitar a declaração da Iberia', false);
    clicar(b);
  }

  // 4. cartão de embarque: lê os QR/Aztec
  function telaCartao() {
    return /cart[aã]o(es)? de embarque/i.test(textoPagina()) &&
      [].slice.call(document.querySelectorAll('canvas, img, svg')).some(function (e) {
        var r = e.getBoundingClientRect(); return visivel(e) && r.width >= 90 && Math.abs(r.width - r.height) < r.width * 0.35;
      });
  }
  async function svgParaImagem(svg) {
    var xml = new XMLSerializer().serializeToString(svg);
    var img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(xml);
    await img.decode();
    var c = document.createElement('canvas');
    var r = svg.getBoundingClientRect();
    c.width = Math.max(300, r.width * 3); c.height = Math.max(300, r.height * 3);
    var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }
  async function lerCartoes() {
    if (!('BarcodeDetector' in window)) return falha('este Chrome não lê QR code (BarcodeDetector)', true);
    var detector = new BarcodeDetector({ formats: ['qr_code', 'aztec', 'pdf417'] });
    var vistos = {}, cartoes = [];
    async function lerVisiveis() {
      var els = [].slice.call(document.querySelectorAll('canvas, img, svg')).filter(visivel);
      for (var k = 0; k < els.length; k++) {
        var e = els[k];
        if (e.tagName === 'IMG' && (e.naturalWidth < 80 || /logo|store|badge|wallet/i.test(e.src + e.alt))) continue;
        if (e.tagName.toLowerCase() === 'svg' && e.getBoundingClientRect().width < 80) continue;
        try {
          var fonte = e.tagName.toLowerCase() === 'svg' ? await svgParaImagem(e) : e;
          var lidos = await detector.detect(fonte);
          for (var j = 0; j < lidos.length; j++) {
            var v = lidos[j].rawValue, b = lerBcbp(v);
            if (!b || vistos[v]) continue;
            vistos[v] = true;
            var card = e, tc = '';
            for (var n = 0; n < 10 && card; n++) { card = card.parentElement; tc = card ? card.innerText : ''; if (/Assento|Seat/i.test(tc) && /Embarque|Boarding|Port[aã]o|Gate/i.test(tc)) break; }
            var pega = function (re) { var m = re.exec(tc || ''); return m ? m[1].trim() : ''; };
            var partes = b.nome.split('/');
            var daEmissao = (job.passageiros || []).filter(function (p) {
              var u = String(p).toUpperCase();
              return partes.every(function (x) { return !x || u.indexOf(x.split(' ')[0]) >= 0; });
            })[0];
            cartoes.push({
              bcbp: v,
              nome: daEmissao || b.nome,
              assento: pega(/(?:Assento|Seat)\s+([0-9]{1,2}[A-K])/i) || b.assento,
              secao: pega(/(?:Grupo|Group|Zona|Zone)\s+([A-Z0-9]{1,2})\b/i),
              seq: b.seq,
              embarqueIni: pega(/(?:Hora de embarque|In[ií]cio do embarque|Boarding time|Embarque)\s+(\d{1,2}:\d{2})/i),
              embarqueFim: pega(/(?:Fim do embarque|Fechamento|Gate closes)\s+(\d{1,2}:\d{2})/i),
              portao: pega(/(?:Port[aã]o|Gate)\s+([A-Z]?\d{1,3}[A-Z]?)\b/i),
              categoria: (function () { var m = /\b(Iberia Plus (?:Clássica|Classica|Prata|Ouro|Platina|Infinita)|Oneworld (?:Ruby|Sapphire|Emerald))\b/i.exec(tc || ''); return m ? m[1] : ''; })()
            });
          }
        } catch (er) { /* não é código */ }
      }
    }
    await dormir(2000);
    await lerVisiveis();
    // vários passageiros: avança carrossel / abas até ler todos
    for (var vez = 0; vez < 10 && job.pax && cartoes.length < job.pax; vez++) {
      var prox = botaoPorTexto(/pr[oó]ximo|seguinte|next|avan[cç]ar/i, null, /voltar|anterior/i);
      if (!prox) break;
      clicar(prox); await dormir(1500); await lerVisiveis();
    }
    if (!cartoes.length) return falha('check-in pode ter sido feito, mas não consegui ler nenhum QR code do cartão da Iberia', true);
    fim({ ok: true, cartoes: cartoes, esperados: job.pax || 0 });
  }

  // 5. telas ainda não mapeadas: regra genérica
  var RE_RECUSA = /n[aã]o,? obrigad|n[aã]o quero|pular|agora n[aã]o|continuar sem|seguir sem|manter (o )?assento|sem assento/i;
  var RE_AVANCA = /^(Continuar|Seguinte|Confirmar|Finalizar|Fazer check-?in|Concluir|Obter cart|Ver cart|Emitir cart|Cart[aã]o de embarque)/i;
  var RE_PROIBIDO = /pagar|comprar|adicionar|contratar|reservar assento|escolher assento|voltar|cancelar|sair/i;
  async function telaGenerica() {
    var t = textoPagina();
    // dado obrigatório vazio (API: documento, nacionalidade, nascimento, validade, endereço nos EUA…)
    var vazios = [].slice.call(document.querySelectorAll('input, select')).filter(function (i) {
      if (!visivel(i) || i.disabled || i.readOnly || i.type === 'hidden' || i.type === 'checkbox' || i.type === 'radio') return false;
      var obrig = i.required || i.getAttribute('aria-required') === 'true' || /ng-invalid-required/.test(i.className);
      return obrig && !i.value;
    });
    if (vazios.length) {
      var rot = vazios.slice(0, 3).map(function (i) { return txt(i.id && document.querySelector('label[for="' + i.id + '"]')) || i.name || i.id; }).filter(Boolean).join(', ');
      return falha('a Iberia pede dados que não estão preenchidos (' + (rot || 'documento/API') + ') — completar no site', true);
    }
    var cobrancas = (t.match(/(?:R\$|€|EUR|BRL)\s*[\d.,]+/g) || []).filter(function (v) { return /[1-9]/.test(v); });
    if (/total a pagar|valor a pagar|pagamento/i.test(t) && cobrancas.length) return falha('a Iberia está cobrando algo no check-in (' + cobrancas[0] + ') — não paguei nada', true);
    var b = botaoPorTexto(RE_RECUSA) || botaoPorTexto(RE_AVANCA, null, RE_PROIBIDO);
    if (!b) return false;
    clicar(b);
    return true;
  }

  async function laco() {
    var vivo = setInterval(function () { if (acabou) return clearInterval(vivo); try { chrome.runtime.sendMessage({ tipo: 'checkin-vivo' }); } catch (e) {} }, 15000);
    var parado = 0;
    while (!acabou) {
      if (Date.now() - inicio > LIMITE_MS) return falha('demorou demais (5 min) na tela ' + (document.title || location.hash), false);
      if (acoes > MAX_ACOES) return falha('passou de ' + MAX_ACOES + ' cliques sem chegar ao cartão (última tela: ' + document.title + ')', false);
      // carregando ("Aguarde um instante")
      if (/Aguarde um instante/i.test(txt(modalAberto()))) { await dormir(1000); continue; }
      var t = textoPagina();
      if (/Access Denied|captcha|n[aã]o sou um rob[oô]|verify you are human/i.test(document.title + ' ' + t.slice(0, 3000))) return falha('a Iberia pediu verificação anti-robô', false);
      if (/\/pago|\/payment|pagamento seguro/i.test(location.href + ' ' + document.title)) return falha('a Iberia levou para a tela de pagamento — não paguei nada', true);

      var assinatura = document.title + '|' + location.hash + '|' + (modalAberto() ? 'M' : '');
      assinaturas[assinatura] = (assinaturas[assinatura] || 0);
      try {
        var m = modalAberto();
        if ($('#ANONYMOUS_LOGIN_INPUT_SURNAME')) {
          await telaLogin();
        } else if (m && m.querySelector('#danger-objs-conditions-objects, input[type="checkbox"]') && /perigos|declar|restri/i.test(txt(m))) {
          if (++assinaturas[assinatura] > 3) return falha('a declaração de mercadorias perigosas não aceitou o clique', false);
          await modalDeclaracao(m);
        } else if (m && !/Aguarde/i.test(txt(m))) {
          // outro aviso: erro conhecido para, informativo fecha
          var tm = txt(m);
          if (/erro|n[aã]o (é|foi) poss[ií]vel|imposs[ií]vel|aeroporto|balc[aã]o/i.test(tm)) return falha('a Iberia avisou: ' + tm.slice(0, 200), /balc[aã]o|aeroporto/i.test(tm));
          var fecha = botaoPorTexto(RE_RECUSA, m) || botaoPorTexto(/Aceitar|Entendi|OK|Continuar|Fechar/i, m, RE_PROIBIDO);
          if (!fecha) return falha('apareceu um aviso da Iberia sem botão conhecido: ' + tm.slice(0, 150), false);
          if (++assinaturas[assinatura] > 3) return falha('o aviso da Iberia não fechou: ' + tm.slice(0, 150), false);
          clicar(fecha);
        } else if ($('#IBCOAC_CHECKIN_BUTTON')) {
          if (++assinaturas[assinatura] > 3) return falha('a seleção de passageiros repetiu sem avançar', false);
          await telaSelecao();
        } else if (telaCartao()) {
          return await lerCartoes();
        } else {
          var agiu = await telaGenerica();
          if (acabou) return;
          if (agiu) { if (++assinaturas[assinatura] > 3) return falha('a tela "' + document.title + '" repetiu sem avançar', false); }
          else if (++parado > 20) return falha('fiquei parado na tela "' + document.title + '" sem saber o que clicar', false);
        }
      } catch (e) { return falha('erro na tela "' + document.title + '": ' + e.message, false); }
      await dormir(2500);
    }
  }

  chrome.runtime.sendMessage({ tipo: 'checkin-meu-trabalho' }, function (r) {
    if (chrome.runtime.lastError || !r || !r.job || r.job.cia !== 'iberia') return;
    job = r.job;
    inicio = r.inicio || Date.now();
    laco();
  });
})();
