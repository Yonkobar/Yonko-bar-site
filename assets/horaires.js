/* Horaires et fermetures exceptionnelles : règles partagées par le site, le dashboard et le serveur. */
(function (root) {
  var WEEK = { 2: [1050, 1440], 3: [1050, 1440], 4: [1050, 1560], 5: [1050, 1560], 6: [960, 1560] };
  function dow(d) { var p = d.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])).getUTCDay(); }
  function addDays(d, n) { var p = d.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n)).toISOString().slice(0, 10); }
  function minutes(t) { var p = t.split(':'); return +p[0] * 60 + +p[1]; }
  function hm(min) { min = min % 1440; var h = Math.floor(min / 60), m = min % 60; return h === 0 && m === 0 ? 'minuit' : h + 'h' + (m ? (m < 10 ? '0' : '') + m : ''); }
  function hhmm(min) { return ('0' + Math.floor(min / 60)).slice(-2) + ':' + ('0' + (min % 60)).slice(-2); }
  function find(list, date) { return (list || []).filter(function (e) { return e.from <= date && date <= e.to; })[0] || null; }
  // [ouverture, fermeture] en minutes (fermeture > 1440 si après minuit), ou null si fermé.
  function hoursFor(list, date) {
    var e = find(list, date);
    if (!e) return WEEK[dow(date)] || null;
    if (e.kind === 'ferme') return null;
    var o = minutes(e.open), c = minutes(e.close);
    return [o, c <= o ? c + 1440 : c];
  }
  // Heures d'arrivée d'un jour à horaires spéciaux : de l'ouverture à 1 h 30 avant la fermeture, au plus tard 23h.
  function specialSlots(e) {
    var o = minutes(e.open), c = minutes(e.close), out = [];
    if (c <= o) c += 1440;
    var start = Math.ceil(o / 30) * 30, end = Math.max(start, Math.min(c - 90, 23 * 60));
    for (var t = start; t <= end && t < 1440; t += 30) out.push(hhmm(t));
    return out;
  }
  function day(d) { var p = d.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2], 12)).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).replace(/ 1 /, ' 1er '); }
  function period(e) { return e.from === e.to ? day(e.from) : 'du ' + day(e.from) + ' au ' + day(e.to); }
  function label(e) { return e.kind === 'ferme' ? 'Fermeture exceptionnelle' : 'Horaires exceptionnels'; }
  function value(e) { return e.kind === 'ferme' ? 'Fermé' : hm(minutes(e.open)) + ' – ' + hm(minutes(e.close)); }
  // Phrase affichée au client pour un jour donné.
  function sentence(e) {
    var base = e.kind === 'ferme' ? 'Le Yonko Bar est exceptionnellement fermé ce jour-là.' : 'Horaires exceptionnels ce jour-là : ' + value(e) + '.';
    return base + (e.message ? ' ' + e.message : '');
  }
  root.YonkoHoraires = { dow: dow, addDays: addDays, minutes: minutes, hm: hm, find: find, hoursFor: hoursFor, specialSlots: specialSlots, day: day, period: period, label: label, value: value, sentence: sentence };
})(typeof globalThis !== 'undefined' ? globalThis : this);
