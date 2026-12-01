// Robô de check-in da GOL — roda em b2c.voegol.com.br.
// Só age em aba aberta pelo robô (checkin-robo.js no background): pergunta ao
// background se esta aba tem um trabalho. Sem trabalho, não faz nada — o Davi
// pode usar o site da GOL normalmente.
//
// Conferido no site real em 30/11/2026 (reserva FBUZUD, GRU→CNF, G3 1488, 4 pax):
//   /check-in/ → localizador (input#input-locator) + origem (input#input-departure,
//       digita o IATA letra por letra e escolhe o item da lista
//       li.m-list-cta__item "… - GRU") → button#input-submit "Buscar" (o id
//       se repete no <gol-button> que embrulha o botão) → "Aguarde um momento enquanto buscamos…"
//   /check-in/proximas-viagens → cartão de cada trecho ("Trecho 1", origem,
//       destino, código da reserva, nº do voo) com o botão do trecho. Check-in
//       já feito = "Acessar cartão de embarque".
//   /check-in/cartao-de-embarque → "Pronto! Seu check-in foi feito"; uma aba
//       por passageiro (li.m-carousel-content__item[role=tab]); o QR (BCBP) é
//       um <img> PNG dentro de .qrcode e troca ao clicar na aba. Assento
//       ("2D, Corredor"), Grupo, Início/Fim do embarque na tela.
// As telas entre "Fazer check-in" e o cartão (seleção de passageiros,
// declarações, assento, extras) ainda NÃO foram vistas (a reserva conferida já
// tinha check-in): seguem regra genérica — dado obrigatório vazio, cobrança ou
// pagamento = para e devolve o motivo; oferta opcional = recusa;
// declaração/termos = marca (autorizado pelo Davi em 21/11/2026);
// "Continuar/Confirmar/Finalizar" = avança.
(function () {
  'use strict';
  if (window.__cdvCheckinGol) return;
  window.__cdvCheckinGol = true;

  var job = null;
  var inicio = Date.now();
  var LIMITE_MS = 5 * 60 * 1000;
  var MAX_ACOES = 35;
  var acoes = 0;
  var acabou = false;
  var buscas = 0;           // vezes que o formulário de busca foi enviado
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
  function rotuloDe(c) {
    var r = c.id && document.querySelector('label[for="' + c.id + '"]');
    return txt(r || c.closest('label') || c.parentElement) + ' ' + (c.getAttribute('aria-label') || '');
  }
  function marcar(caixa) {
    if (!caixa || caixa.checked) return;
    var rot = caixa.id && document.querySelector('label[for="' + caixa.id + '"]');
    clicar(rot || caixa.closest('label') || caixa);
    if (!caixa.checked) clicar(caixa);
  }
  // Angular (v21 no site da GOL): a lista de aeroportos só abre digitando
  // letra por letra (conferido em 30/11/2026: valor de uma vez não abre a lista)
  async function digitar(input, valor) {
    input.click();
    input.focus();
    var set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    set.call(input, '');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    for (var i = 0; i < valor.length; i++) {
      var ch = valor[i];
      input.dispatchEvent(new KeyboardEvent('keydown', { key: ch, bubbles: true }));
      set.call(input, input.value + ch);
      input.dispatchEvent(new InputEvent('input', { bubbles: true, data: ch, inputType: 'insertText' }));
      input.dispatchEvent(new KeyboardEvent('keyup', { key: ch, bubbles: true }));
      await dormir(150);
    }
  }
  function $(sel) { var e = document.querySelector(sel); return visivel(e) ? e : null; }
  function modalAberto() {
    return [].slice.call(document.querySelectorAll('[role="dialog"], .modal.show, .m-modal, .cdk-overlay-pane, ngb-modal-window'))
      .filter(function (m) { return visivel(m) && !/onetrust|ot-sdk|cookie/i.test(m.id + ' ' + m.className); })[0] || null;
  }
  function botoes(raiz) {
    return [].slice.call((raiz || document).querySelectorAll('button, a.a-btn, input[type="submit"], [role="button"]'))
      .filter(function (b) {
        return visivel(b) && !b.disabled && b.getAttribute('aria-disabled') !== 'true' && !/a-btn--disabled/.test(b.className) &&
          !b.closest('#onetrust-consent-sdk, #onetrust-banner-sdk');
      });
  }
  function botaoPorTexto(re, raiz, evitar) {
    return botoes(raiz).filter(function (b) {
      var t = txt(b) + ' ' + (b.getAttribute('aria-label') || '');
      return re.test(t) && !(evitar && evitar.test(t));
    })[0] || null;
  }
  function textoPagina() { var m = document.querySelector('main'); return (m || document.body || {}).innerText || ''; }

  function fim(resultado) {
    if (acabou) return;
    acabou = true;
    chrome.runtime.sendMessage({ tipo: 'checkin-resultado', resultado: resultado });
  }
  function falha(motivo, definitivo) { fim({ ok: false, erro: motivo, definitivo: !!definitivo, url: location.pathname }); }

  // ── leitura do BCBP (IATA Resolução 792) ──
  function lerBcbp(v) {
    v = String(v || '');
    if (!/^M[1-9]/.test(v) || v.length < 58) return null;
    var seq = String(parseInt(v.slice(52, 57), 10) || '');
    return { nome: v.slice(2, 22).trim(), pnr: v.slice(23, 30).trim(), origem: v.slice(30, 33), destino: v.slice(33, 36),
      voo: v.slice(36, 39).trim() + v.slice(39, 44).trim(), assento: v.slice(48, 52).replace(/^0+/, ''), seq: seq ? ('000' + seq).slice(-3) : '' };
  }

  // ── telas ──

  // 1. busca: localizador + origem
  async function telaBusca() {
    var erro = /n[aã]o (encontramos|localizamos|foi poss[ií]vel encontrar)|reserva n[aã]o encontrada|dados (informados )?(est[aã]o )?incorretos/i.exec(textoPagina() + ' ' + txt(modalAberto()));
    if (erro && buscas) return falha('a GOL não encontrou a reserva ' + job.pnr + ' com origem ' + job.origem, true);
    if (buscas >= 3) return falha('a busca da reserva na GOL não saiu do formulário depois de 3 tentativas', false);
    var p = $('input#input-locator'), o = $('input#input-departure');
    if (!p || !o) return falha('o formulário de check-in da GOL mudou (campos de localizador/origem não encontrados)', false);
    await digitar(p, job.pnr);
    await dormir(300);
    await digitar(o, job.origem);
    // lista de aeroportos: item que termina com "- GRU"
    var item = null;
    for (var i = 0; i < 10 && !item; i++) {
      await dormir(500);
      item = [].slice.call(document.querySelectorAll('li.m-list-cta__item')).filter(function (li) {
        return visivel(li) && new RegExp('-\\s*' + job.origem + '\\s*$', 'i').test(txt(li));
      })[0] || null;
    }
    if (!item) return falha('a GOL não mostrou o aeroporto ' + job.origem + ' na lista de origem', false);
    clicar(item.querySelector('button') || item);
    await dormir(600);
    // id repetido: <gol-button id="input-submit"> embrulha <button id="input-submit">
    var b = $('button#input-submit');
    if (!b || b.disabled || /a-btn--disabled/.test(b.className)) return falha('o botão Buscar da GOL não liberou depois de preencher localizador e origem', false);
    buscas++;
    clicar(b);
    // a busca leva 10–20 s ("Aguarde um momento enquanto buscamos a sua
    // reserva") e o formulário continua no DOM: espera trocar de tela
    var antes = location.pathname;
    for (var w = 0; w < 45 && location.pathname === antes; w++) {
      await dormir(1000);
      if (/n[aã]o (encontramos|localizamos|foi poss[ií]vel encontrar)|reserva n[aã]o encontrada|dados (informados )?(est[aã]o )?incorretos/i.test(textoPagina() + ' ' + txt(modalAberto()))) break;
    }
  }

  // 2. próximas viagens: botão do trecho certo
  //    cada trecho é um <gol-bar-info-flight> (.bar-info-flight) com o botão
  //    dentro de <gol-manage-your-travel> (.manage-your-travel__section--accept-terms)
  function blocoDoTrecho() {
    var cands = [].slice.call(document.querySelectorAll('.bar-info-flight'));
    if (!cands.length) cands = [].slice.call(document.querySelectorAll('main *')).filter(function (e) { return /Trecho/i.test(e.innerText || '') && e.querySelector('button'); });
    cands = cands.filter(function (e) {
      var t = e.innerText || '';
      return visivel(e) && t.indexOf(job.origem) >= 0 && t.indexOf(job.destino) >= 0 &&
        [].slice.call(e.querySelectorAll('button')).some(function (x) { return /check-?in|cart[aã]o de embarque/i.test(txt(x)); });
    });
    // o menor bloco que ainda tem origem, destino e botão
    cands.sort(function (a, b) { return (a.innerText || '').length - (b.innerText || '').length; });
    return cands[0] || null;
  }
  async function telaViagens() {
    // a lista aparece alguns segundos depois de a URL trocar
    var bloco = null;
    for (var w = 0; w < 20 && !bloco; w++) { bloco = blocoDoTrecho(); if (!bloco) await dormir(1000); }
    if (!bloco) return falha('a reserva aberta na GOL não mostra o trecho ' + job.origem + '→' + job.destino, true);
    var t = txt(bloco);
    // termos do check-in no próprio trecho (seção "accept-terms"): autorizado
    // pelo Davi em 21/11/2026 marcar sempre a declaração dos termos
    [].slice.call(bloco.querySelectorAll('input[type="checkbox"]')).filter(function (c) {
      return !c.disabled && !RE_NAO_MARCA.test(rotuloDe(c));
    }).forEach(marcar);
    await dormir(500);
    var faz = botaoPorTexto(/(fazer|realizar|iniciar)\s*check-?in|^check-?in$/i, bloco, /cancelar/i);
    var ja = botaoPorTexto(/cart[aã]o de embarque/i, bloco);
    if (faz) return clicar(faz);
    if (ja) return clicar(ja);
    if (/check-?in (ainda )?(n[aã]o (est[aá] )?(dispon[ií]vel|liberado|aberto)|fechado|encerrado)|dispon[ií]vel a partir/i.test(t))
      return falha('o check-in deste voo não está aberto no site da GOL', false);
    if (/aeroporto|balc[aã]o/i.test(t)) return falha('a GOL pede check-in no aeroporto: ' + t.slice(0, 160), true);
    return falha('a GOL não mostrou botão de check-in liberado no trecho ' + job.origem + '→' + job.destino + ': ' + t.slice(0, 160), false);
  }

  // 3. cartão de embarque: uma aba por passageiro, QR em .qrcode img
  function telaCartao() {
    return /cartao-de-embarque/.test(location.pathname) && !!document.querySelector('.qrcode img, .qrcode canvas, .qrcode svg');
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
    var tp = function () { return textoPagina(); };
    var pega = function (re) { var m = re.exec(tp()); return m ? m[1].trim() : ''; };
    async function lerAtual() {
      var e = document.querySelector('.qrcode img, .qrcode canvas, .qrcode svg');
      if (!e) return false;
      if (e.tagName === 'IMG') await e.decode().catch(function () {});
      var lidos = [];
      try { lidos = await detector.detect(e.tagName.toLowerCase() === 'svg' ? await svgParaImagem(e) : e); } catch (er) { return false; }
      for (var j = 0; j < lidos.length; j++) {
        var v = lidos[j].rawValue, b = lerBcbp(v);
        if (!b || vistos[v]) continue;
        vistos[v] = true;
        var partes = b.nome.split('/');
        var daEmissao = (job.passageiros || []).filter(function (p) {
          var u = String(p).toUpperCase();
          return partes.every(function (x) { return !x || u.indexOf(x.split(' ')[0]) >= 0; });
        })[0];
        cartoes.push({
          bcbp: v,
          nome: daEmissao || b.nome,
          assento: pega(/Assento\s+([0-9]{1,2}[A-K])\b/i) || b.assento,
          secao: pega(/Grupo\s+([A-Z0-9]{1,2})\b/i),
          seq: b.seq,
          embarqueIni: pega(/In[ií]cio do embarque\s+(\d{1,2}:\d{2})/i),
          embarqueFim: pega(/Fim do embarque\s+(\d{1,2}:\d{2})/i),
          portao: pega(/Port[aã]o\s+([A-Z]?\d{1,3}[A-Z]?)\b/i),
          categoria: (function () { var m = /\b(Smiles (?:Ouro|Prata|Diamante)|OURO|PRATA|DIAMANTE)\b/.exec(tp()); return m ? m[1] : ''; })()
        });
        return true;
      }
      return false;
    }
    await dormir(1500);
    var abas = [].slice.call(document.querySelectorAll('li.m-carousel-content__item[role="tab"], li.m-carousel-content__item'));
    if (!abas.length) {
      await lerAtual();
    } else {
      for (var i = 0; i < abas.length; i++) {
        clicar(abas[i]);
        var ok = false;
        for (var k = 0; k < 6 && !ok; k++) { await dormir(700); ok = await lerAtual(); }
      }
    }
    if (!cartoes.length) return falha('check-in feito na GOL, mas não consegui ler nenhum QR code do cartão', true);
    fim({ ok: true, cartoes: cartoes, esperados: job.pax || abas.length || 0 });
  }

  // 4. telas ainda não mapeadas: regra genérica
  var RE_RECUSA = /n[aã]o,? obrigad|n[aã]o quero|pular|agora n[aã]o|continuar sem|seguir sem|manter (o )?assento|sem assento|talvez depois/i;
  var RE_AVANCA = /^(Continuar|Prosseguir|Avan[cç]ar|Seguir|Confirmar|Finalizar|Fazer check-?in|Concluir|Acessar cart|Ver cart|Gerar cart|Emitir cart|Cart[aã]o de embarque)/i;
  var RE_PROIBIDO = /pagar|comprar|adicionar|contratar|reservar assento|escolher assento|alterar assento|antecipar|voltar|cancelar|sair|anterior/i;
  var RE_NAO_MARCA = /oferta|novidade|newsletter|publicidade|promo|comunica|e-?mail|sms|whats|comprar|seguro|cookie/i;
  async function telaGenerica() {
    var t = textoPagina();
    var vazios = [].slice.call(document.querySelectorAll('main input, main select')).filter(function (i) {
      if (!visivel(i) || i.disabled || i.readOnly || i.type === 'hidden' || i.type === 'checkbox' || i.type === 'radio') return false;
      var obrig = i.required || i.getAttribute('aria-required') === 'true';
      return obrig && !i.value;
    });
    if (vazios.length) {
      var rot = vazios.slice(0, 3).map(function (i) { return txt(i.id && document.querySelector('label[for="' + i.id + '"]')) || i.placeholder || i.id; }).filter(Boolean).join(', ');
      return falha('a GOL pede dados que não estão preenchidos (' + (rot || 'documento') + ') — completar no site', true);
    }
    var cobrancas = (t.match(/R\$\s*[\d.,]+/g) || []).filter(function (v) { return /[1-9]/.test(v); });
    if (/total a pagar|valor a pagar|forma de pagamento|finalizar (a )?compra/i.test(t) && cobrancas.length)
      return falha('a GOL está cobrando algo no check-in (' + cobrancas[0] + ') — não paguei nada', true);
    // passageiros e declarações: marca tudo que não for oferta
    var raiz = modalAberto() || document.querySelector('main') || document;
    [].slice.call(raiz.querySelectorAll('input[type="checkbox"]')).filter(function (c) {
      return !c.disabled && !RE_NAO_MARCA.test(rotuloDe(c)) && (visivel(c) || visivel(c.closest('label')) || visivel(c.parentElement));
    }).forEach(marcar);
    var sel = botaoPorTexto(/selecionar todos/i, raiz);
    if (sel) clicar(sel);
    await dormir(500);
    var b = botaoPorTexto(RE_RECUSA, raiz) || botaoPorTexto(RE_AVANCA, raiz, RE_PROIBIDO);
    if (!b) return false;
    clicar(b);
    return true;
  }

  async function laco() {
    var vivo = setInterval(function () { if (acabou) return clearInterval(vivo); try { chrome.runtime.sendMessage({ tipo: 'checkin-vivo' }); } catch (e) {} }, 15000);
    var parado = 0;
    while (!acabou) {
      if (Date.now() - inicio > LIMITE_MS) return falha('demorou demais (5 min) na tela ' + location.pathname, false);
      if (acoes > MAX_ACOES) return falha('passou de ' + MAX_ACOES + ' cliques sem chegar ao cartão (última tela: ' + location.pathname + ')', false);
      var t = textoPagina();
      if (/Aguarde um momento|buscamos a sua reserva|carregando/i.test(t.slice(0, 400))) { await dormir(1500); continue; }
      if (/Access Denied|captcha|n[aã]o sou um rob[oô]|verify you are human/i.test(document.title + ' ' + t.slice(0, 3000))) return falha('a GOL pediu verificação anti-robô', false);
      if (/pagamento/i.test(location.pathname)) return falha('a GOL levou para a tela de pagamento — não paguei nada', true);

      var assinatura = location.pathname + '|' + (modalAberto() ? 'M' : '');
      assinaturas[assinatura] = (assinaturas[assinatura] || 0);
      try {
        var m = modalAberto();
        if (telaCartao()) {
          return await lerCartoes();
        } else if ($('input#input-locator')) {
          if (++assinaturas[assinatura] > 4) return falha('o formulário de busca da GOL repetiu sem avançar', false);
          await telaBusca();
        } else if (/proximas-viagens/.test(location.pathname) && !m) {
          if (++assinaturas[assinatura] > 3) return falha('a lista de viagens da GOL repetiu sem avançar', false);
          await telaViagens();
        } else if (m && /erro|n[aã]o (é|foi) poss[ií]vel|imposs[ií]vel|balc[aã]o|dirija-se/i.test(txt(m)) && !/perigos|declar|termo/i.test(txt(m))) {
          var tm = txt(m);
          return falha('a GOL avisou: ' + tm.slice(0, 200), /balc[aã]o|aeroporto|dirija-se/i.test(tm));
        } else {
          var agiu = await telaGenerica();
          if (acabou) return;
          if (agiu) { if (++assinaturas[assinatura] > 3) return falha('a tela "' + location.pathname + '" repetiu sem avançar', false); }
          else if (++parado > 20) return falha('fiquei parado na tela "' + location.pathname + '" sem saber o que clicar', false);
        }
      } catch (e) { return falha('erro na tela "' + location.pathname + '": ' + e.message, false); }
      await dormir(2500);
    }
  }

  chrome.runtime.sendMessage({ tipo: 'checkin-meu-trabalho' }, function (r) {
    if (chrome.runtime.lastError || !r || !r.job || r.job.cia !== 'gol') return;
    job = r.job;
    inicio = r.inicio || Date.now();
    laco();
  });
})();
