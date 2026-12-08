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
 * (o botão não aparece).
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

  var CIAS = [
    {
      id: 'aireuropa', nome: 'Air Europa',
      eh: function (cia, nvoo) { return /air\s*europa/i.test(cia) || /^UX\s*\d/i.test(nvoo); },
      url: function (ctx) {
        var sob = sobrenome(ctx.r, ctx.opcoes);
        if (!sob) return '';
        return 'https://www.aireuropa.com/br/br/mytrips/managereservation?reservationId=' +
          encodeURIComponent(ctx.pnr) + '&lastName=' + encodeURIComponent(sob) +
          '&checkinBox=false&search=true';
      }
    },
    {
      id: 'azul', nome: 'Azul',
      eh: function (cia, nvoo) { return /azul/i.test(cia) || /^AD\s*\d/i.test(nvoo); },
      url: function (ctx) {
        var origem = String((ctx.r && ctx.r.origem) || '').trim().toUpperCase();
        if (!origem) return '';
        return 'https://www.voeazul.com.br/br/pt/home/minhas-viagens?pnr=' +
          encodeURIComponent(ctx.pnr) + '&origin=' + encodeURIComponent(origem);
      }
    }
  ];

  // Devolve { url, cia, nome } ou null
  function montar(r, opcoes) {
    if (!r || (r.tipo !== 'voo' && r.tipo !== 'pacote')) return null;
    var pnr = pnrPrincipal(r);
    if (!pnr) return null;
    var cia = String(r.ciaIda || r.cia || '');
    var nvoo = String(r.nvooIda || r.nvoo || '').trim();
    for (var i = 0; i < CIAS.length; i++) {
      var c = CIAS[i];
      if (!c.eh(cia, nvoo)) continue;
      var url = c.url({ r: r, opcoes: opcoes || {}, pnr: pnr, cia: cia, nvoo: nvoo });
      return url ? { url: url, cia: c.id, nome: c.nome } : null;
    }
    return null;
  }

  return { montar: montar, sobrenome: sobrenome, pnrPrincipal: pnrPrincipal, CIAS: CIAS };
});
