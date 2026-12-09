/**
 * link-reserva.js — Clube do Viajante · Concierge
 *
 * Ponto ÚNICO dos links de "Acessar reserva": monta o endereço que abre a
 * reserva já dentro do site da companhia aérea.
 *
 * Usado em:
 *   - index.html  (painel, lista de Reservas)  → <script src="link-reserva.js">  → window.LinkReserva
 *   - portal.html (portal do cliente)           → <script src="link-reserva.js"> → window.LinkReserva
 *   - Node (testes)                             → require('./link-reserva.js')
 *
 * Para mapear uma companhia nova: acrescentar UMA entrada na lista `CIAS`
 * ({ id, nome, eh(cia, nvoo), url(ctx) }). Companhia não mapeada → sem link
 * (o botão não aparece). Cada companhia decide o que exige: Azul e Air Europa
 * abrem pelo localizador (PNR); a LATAM não aceita o localizador e abre pelo
 * número de compra (`numCompra`, LA + 7 dígitos + 4 letras, ex. LA9577005HNJA),
 * gravado na reserva ou tirado do nome do anexo do comprovante. LATAM sem
 * número de compra ou sem sobrenome abre a página geral "Minhas viagens"
 * (`generico`; a pessoa digita localizador e sobrenome) e `montar` devolve
 * `generico: true`. Air France, flydubai, GOL e Qatar Airways não têm link
 * direto: entram só com o link geral (`generico`), onde a pessoa digita os
 * dados da reserva.
 */
(function (raiz, fabrica) {
  var api = fabrica();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else raiz.LinkReserva = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Localizador principal: 1º item do campo pnr (mesma regra de pnrPrincipal do lembrete-voo.js)
  function pnrPrincipal(r) {
    var p = String((r && r.pnr) || '').split(/[,;\/\s]+/).filter(Boolean)[0] || '';
    return p.toUpperCase();
  }

  function semAcento(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  }

  function nomeDe(p) {
    if (!p) return '';
    if (typeof p === 'string') return p;
    return String(p.nome || p.name || '');
  }

  // Sobrenome para o site da companhia: última palavra do 1º nome disponível
  // (1º passageiro → cliente da reserva → opcoes.nomeCliente), sem acento, maiúsculas.
  function sobrenome(r, opcoes) {
    var cand = [];
    var pax = r && Array.isArray(r.passageiros) ? r.passageiros : [];
    if (pax.length) cand.push(nomeDe(pax[0]));
    cand.push(r && r.cliente);
    cand.push(opcoes && opcoes.nomeCliente);
    for (var i = 0; i < cand.length; i++) {
      var n = semAcento(cand[i]).toUpperCase().replace(/[^A-Z]+/g, ' ').trim();
      if (n) {
        var partes = n.split(' ');
        return partes[partes.length - 1];
      }
    }
    return '';
  }

  // Número de compra da LATAM: LA + 6 a 8 dígitos + 3 a 5 letras (normalmente LA + 7 + 4)
  var RE_NUM_COMPRA = /^LA\d{6,8}[A-Z]{3,5}$/;
  var RE_NUM_COMPRA_TEXTO = /(^|[^A-Z0-9])(LA\d{6,8}[A-Z]{3,5})(?![A-Z0-9])/;

  // Acha o número de compra num texto qualquer (ex. nome do PDF). '' se não achar.
  function numCompraDoTexto(s) {
    var m = String(s || '').toUpperCase().match(RE_NUM_COMPRA_TEXTO);
    return m ? m[2] : '';
  }

  // Número de compra da reserva: campo numCompra (normalizado) ou, se faltar,
  // o que aparecer no nome de um anexo (arquivosAnexos[].nome, arquivoAnexo.nome).
  function numCompraDe(r) {
    if (!r) return '';
    var n = String(r.numCompra || '').toUpperCase().replace(/\s+/g, '');
    if (RE_NUM_COMPRA.test(n)) return n;
    var nomes = [];
    if (Array.isArray(r.arquivosAnexos)) {
      r.arquivosAnexos.forEach(function (a) { if (a && a.nome) nomes.push(a.nome); });
    }
    if (r.arquivoAnexo && r.arquivoAnexo.nome) nomes.push(r.arquivoAnexo.nome);
    for (var i = 0; i < nomes.length; i++) {
      var achado = numCompraDoTexto(nomes[i]);
      if (achado) return achado;
    }
    return '';
  }

  var CIAS = [
    {
      id: 'aireuropa', nome: 'Air Europa',
      eh: function (cia, nvoo) { return /air\s*europa/i.test(cia) || /^UX\s*\d/i.test(nvoo); },
      url: function (ctx) {
        if (!ctx.pnr) return '';
        var sob = sobrenome(ctx.r, ctx.opcoes);
        if (!sob) return '';
        return 'https://www.aireuropa.com/br/br/mytrips/managereservation?reservationId=' +
          encodeURIComponent(ctx.pnr) + '&lastName=' + encodeURIComponent(sob) +
          '&checkinBox=false&search=true';
      }
    },
    {
      // Air France: sem link direto (conferido em 08/12/2026). /trip, /trip/flight-details
      // e /trip/trip-details com ?bookingCode=&lastName= não abrem nem preenchem nada, e o
      // endereço final /trip/trip-details/<uuid> é da sessão do navegador. Abre sempre a
      // página geral (generico), onde a pessoa digita código da reserva e sobrenome.
      id: 'airfrance', nome: 'Air France',
      generico: 'https://wwws.airfrance.com.br/trip/flight-details',
      eh: function (cia, nvoo) { return /air\s*france/i.test(cia) || /^AF\s*-?\s*\d/i.test(nvoo); },
      url: function () { return ''; }
    },
    {
      id: 'azul', nome: 'Azul',
      eh: function (cia, nvoo) { return /azul/i.test(cia) || /^AD\s*\d/i.test(nvoo); },
      url: function (ctx) {
        if (!ctx.pnr) return '';
        var origem = String((ctx.r && ctx.r.origem) || '').trim().toUpperCase();
        if (!origem) return '';
        return 'https://www.voeazul.com.br/br/pt/home/minhas-viagens?pnr=' +
          encodeURIComponent(ctx.pnr) + '&origin=' + encodeURIComponent(origem);
      }
    },
    {
      // flydubai: sem link direto (informado pelo Davi em 09/12/2026). Abre sempre a
      // página geral (generico), onde a pessoa acessa "Manage booking".
      id: 'flydubai', nome: 'flydubai',
      generico: 'https://www.flydubai.com/en-br/',
      eh: function (cia, nvoo) { return /fly\s*dubai/i.test(cia) || /^FZ\s*-?\s*\d/i.test(nvoo); },
      url: function () { return ''; }
    },
    {
      // GOL: sem link direto (informado pelo Davi em 08/12/2026). A pessoa digita os
      // dados em /minhas-viagens/encontrar-viagem e a reserva abre em
      // /minhas-viagens/detalhes-da-viagem, sem identificador no endereço (fica na
      // sessão do navegador). Abre sempre a página geral (generico).
      id: 'gol', nome: 'GOL',
      generico: 'https://b2c.voegol.com.br/minhas-viagens/encontrar-viagem',
      eh: function (cia, nvoo) { return /\bgol\b/i.test(cia) || /^G3\s*-?\s*\d/i.test(nvoo); },
      url: function () { return ''; }
    },
    {
      // A LATAM recusa o localizador (INVALID_ORDER): abre pelo número de compra.
      // Sem número de compra ou sem sobrenome: abre "Minhas viagens" (generico),
      // onde a pessoa digita localizador e sobrenome.
      id: 'latam', nome: 'LATAM',
      generico: 'https://www.latamairlines.com/br/pt/minhas-viagens',
      eh: function (cia, nvoo) { return /latam|\btam\b/i.test(cia) || /^(LA|JJ)\s*\d/i.test(nvoo); },
      url: function (ctx) {
        var num = numCompraDe(ctx.r);
        var sob = sobrenome(ctx.r, ctx.opcoes).toLowerCase();
        if (!num || !sob) return '';
        return 'https://www.latamairlines.com/br/pt/minhas-viagens/second-detail?orderId=' +
          encodeURIComponent(num) + '&lastname=' + encodeURIComponent(sob);
      }
    },
    {
      // Qatar Airways: sem link direto (informado pelo Davi em 09/12/2026). Abre sempre a
      // página geral (generico), onde a pessoa acessa a reserva.
      id: 'qatar', nome: 'Qatar Airways',
      generico: 'https://www.qatarairways.com/pt-br/homepage.html',
      eh: function (cia, nvoo) { return /qatar/i.test(cia) || /^QR\s*-?\s*\d/i.test(nvoo); },
      url: function () { return ''; }
    }
  ];

  // Devolve { url, cia, nome, generico } ou null (generico:true = página geral da cia)
  function montar(r, opcoes) {
    if (!r || (r.tipo !== 'voo' && r.tipo !== 'pacote')) return null;
    var pnr = pnrPrincipal(r); // pode vir vazio: cada companhia decide se exige
    var cia = String(r.ciaIda || r.cia || '');
    var nvoo = String(r.nvooIda || r.nvoo || '').trim();
    for (var i = 0; i < CIAS.length; i++) {
      var c = CIAS[i];
      if (!c.eh(cia, nvoo)) continue;
      var url = c.url({ r: r, opcoes: opcoes || {}, pnr: pnr, cia: cia, nvoo: nvoo });
      if (url) return { url: url, cia: c.id, nome: c.nome, generico: false };
      return c.generico ? { url: c.generico, cia: c.id, nome: c.nome, generico: true } : null;
    }
    return null;
  }

  return {
    montar: montar, sobrenome: sobrenome, pnrPrincipal: pnrPrincipal,
    numCompraDe: numCompraDe, numCompraDoTexto: numCompraDoTexto, CIAS: CIAS
  };
});
