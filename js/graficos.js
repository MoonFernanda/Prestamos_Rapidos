/* Gráficos SVG sin librerías externas (sin CDN): dona, barras apiladas/simples y líneas.
   Cada gráfico lleva role="img" + aria-label y una leyenda/tabla textual, para que no dependa solo del color. */
const Graficos = (() => {
  const PALETA = ['#4f46e5', '#0d9488', '#d97706', '#dc2626', '#7c3aed', '#2563eb', '#16a34a', '#64748b'];
  const e = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = n => new Intl.NumberFormat('es-PE', { maximumFractionDigits: 0 }).format(n);

  /** items: [{etiqueta, valor, color?}] */
  function dona(items, { titulo = 'Distribución', centro = null, formato = num } = {}) {
    const total = items.reduce((a, i) => a + (i.valor || 0), 0);
    const R = 15.9155, C = 100;           // circunferencia = 100 -> los porcentajes son los dasharray
    let acumulado = 0;
    const arcos = total ? items.map((it, k) => {
      const pct = it.valor * 100 / total;
      const a = `<circle r="${R}" cx="21" cy="21" fill="none" stroke="${it.color || PALETA[k % PALETA.length]}" stroke-width="6"
        stroke-dasharray="${pct} ${C - pct}" stroke-dashoffset="${25 - acumulado}"><title>${e(it.etiqueta)}: ${formato(it.valor)}</title></circle>`;
      acumulado += pct; return a;
    }).join('') : '';
    const resumen = items.map(i => `${i.etiqueta} ${formato(i.valor)}`).join(', ');
    return `<div class="gr-dona">
      <div class="gr-aro"><svg viewBox="0 0 42 42" role="img" aria-label="${e(titulo)}: ${e(total ? resumen : 'sin datos')}">
        <circle r="${R}" cx="21" cy="21" fill="none" stroke="#eceefa" stroke-width="6"/>${arcos}
        </svg>
        <div class="gr-centro"><strong>${e(centro === null ? formato(total) : centro)}</strong><small>${total ? 'total' : 'sin datos'}</small></div></div>
      <ul class="gr-leyenda">${items.map((it, k) => `<li><i style="background:${it.color || PALETA[k % PALETA.length]}"></i>
        <span>${e(it.etiqueta)}</span><strong>${formato(it.valor)}</strong></li>`).join('')}</ul></div>`;
  }

  /** Barras verticales. items: [{etiqueta, valor, color?}]. Con muchas barras se adelgaza el eje y solo se rotulan las relevantes. */
  function barras(items, { titulo = 'Barras', formato = num, alto = 170 } = {}) {
    if (!items.length) return '<p class="txt-muted gr-vacio">Sin datos en el periodo.</p>';
    const max = Math.max(...items.map(i => i.valor), 1);
    const n = items.length;
    const W = n <= 14 ? 320 : Math.min(n * 24, 760), H = alto + 6, base = H - 26, ancho = W / n;
    const pasoEje = Math.max(1, Math.ceil(n / 8));            // etiquetas del eje: como máximo ~8
    // Con muchas barras se rotulan primero las más altas, sin que dos etiquetas queden pegadas
    const hueco = Math.ceil(48 / ancho), rotulos = new Set();
    if (n > 8) items.map((it, k) => [it.valor, k]).sort((p, q) => q[0] - p[0])
      .forEach(([v, k]) => { if (v > 0 && ![...rotulos].some(r => Math.abs(r - k) < hueco)) rotulos.add(k); });
    const b = items.map((it, k) => {
      const h = Math.max(it.valor / max * (base - 16), it.valor > 0 ? 2 : 0);
      const x = k * ancho + ancho * .18, w = ancho * .64;
      const verValor = n <= 8 || rotulos.has(k);
      const verEje = k % pasoEje === 0;
      return `<g><rect x="${x}" y="${base - h}" width="${w}" height="${h}" rx="${n > 14 ? 2 : 4}" fill="${it.color || PALETA[0]}"><title>${e(it.etiqueta)}: ${formato(it.valor)}</title></rect>
        ${verValor ? `<text x="${k === 0 ? Math.max(x, 2) : x + w / 2}" y="${base - h - 4}" text-anchor="${k === 0 ? 'start' : 'middle'}" class="gr-val">${formato(it.valor)}</text>` : ''}
        ${verEje ? `<text x="${k === 0 ? Math.max(x, 2) : x + w / 2}" y="${H - 8}" text-anchor="${k === 0 ? 'start' : 'middle'}" class="gr-eje">${e(it.etiqueta)}</text>` : ''}</g>`;
    }).join('');
    const resumen = items.map(i => `${i.etiqueta} ${formato(i.valor)}`).join(', ');
    return `<svg class="gr-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${e(titulo)}: ${e(resumen)}">
      <line x1="0" x2="${W}" y1="${base}" y2="${base}" stroke="#d7daeb"/>${b}</svg>`;
  }

  /** Barras horizontales en HTML (etiquetas largas legibles). items: [{etiqueta, valor, color?}] */
  function barrasH(items, { formato = num } = {}) {
    if (!items.length) return '<p class="txt-muted gr-vacio">Sin datos en el periodo.</p>';
    const max = Math.max(...items.map(i => i.valor), 1);
    return '<div class="gr-barras-h">' + items.map((it, k) => `<div class="gr-fila"><span>${e(it.etiqueta)}</span>
      <div class="gr-pista" role="img" aria-label="${e(it.etiqueta)}: ${formato(it.valor)}"><i style="width:${it.valor * 100 / max}%;background:${it.color || PALETA[k % PALETA.length]}"></i></div>
      <strong>${formato(it.valor)}</strong></div>`).join('') + '</div>';
  }

  /** Línea con área. puntos: [{etiqueta, valor}] */
  function linea(puntos, { titulo = 'Evolución', formato = num, alto = 170, color = PALETA[0] } = {}) {
    if (!puntos.length) return '<p class="txt-muted gr-vacio">Sin datos en el periodo.</p>';
    const W = 320, H = alto + 6, pad = 26, base = H - 26;
    const max = Math.max(...puntos.map(p => p.valor), 1);
    const x = i => puntos.length === 1 ? W / 2 : pad + i * (W - pad * 2) / (puntos.length - 1);
    const y = v => base - v / max * (base - 22);
    const trazo = puntos.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.valor).toFixed(1)}`).join(' ');
    const area = `${trazo} L${x(puntos.length - 1).toFixed(1)},${base} L${x(0).toFixed(1)},${base} Z`;
    const paso = Math.ceil(puntos.length / 4);
    const marcas = puntos.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.valor)}" r="3.4" fill="#fff" stroke="${color}" stroke-width="2"><title>${e(p.etiqueta)}: ${formato(p.valor)}</title></circle>
      ${i % paso === 0 ? `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" class="gr-eje">${e(p.etiqueta)}</text>` : ''}`).join('');
    const resumen = puntos.map(p => `${p.etiqueta} ${formato(p.valor)}`).join(', ');
    return `<svg class="gr-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${e(titulo)}: ${e(resumen)}">
      <line x1="0" x2="${W}" y1="${base}" y2="${base}" stroke="#d7daeb"/>
      <path d="${area}" fill="${color}" opacity=".12"/><path d="${trazo}" fill="none" stroke="${color}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>${marcas}</svg>`;
  }

  /** Barra horizontal de composición (p. ej. capital vs. interés). partes: [{etiqueta, valor, color?}] */
  function composicion(partes, { formato = n => 'S/ ' + num(n) } = {}) {
    const total = partes.reduce((a, p) => a + p.valor, 0) || 1;
    return `<div class="gr-comp" role="img" aria-label="${e(partes.map(p => p.etiqueta + ' ' + formato(p.valor)).join(', '))}">
      ${partes.map((p, k) => `<span style="width:${p.valor * 100 / total}%;background:${p.color || PALETA[k]}"></span>`).join('')}</div>
      <div class="gr-leyenda row">${partes.map((p, k) => `<span class="row" style="gap:6px"><i style="background:${p.color || PALETA[k]}"></i>${e(p.etiqueta)}: <strong>${formato(p.valor)}</strong></span>`).join('')}</div>`;
  }

  return { dona, barras, barrasH, linea, composicion, PALETA };
})();