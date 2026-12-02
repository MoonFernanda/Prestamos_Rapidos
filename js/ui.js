/* =====================================================================
   Utilidades de interfaz compartidas por todas las páginas.
   ===================================================================== */

/* ---------- Texto seguro y formatos ---------- */
function esc(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, c => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
const _soles = new Intl.NumberFormat('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
function soles(n) { return n === null || n === undefined ? '—' : 'S/ ' + _soles.format(Number(n)); }
function solesCorto(n) {
  const v = Number(n || 0);
  if (v >= 1000000) return 'S/ ' + (v / 1000000).toFixed(2) + ' M';
  if (v >= 1000) return 'S/ ' + (v / 1000).toFixed(1) + 'k';
  return soles(v);
}
function aFecha(v) { return v ? new Date(v.length === 10 ? v + 'T00:00:00' : v) : null; }
function fecha(v) {
  const d = aFecha(v);
  return d ? d.toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' }).replace('.', '') : '—';
}
function fechaHora(v) {
  const d = aFecha(v);
  if (!d) return '—';
  return fecha(v) + ' · ' + d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });
}
function hace(v) {
  const d = aFecha(v);
  if (!d) return '—';
  const min = Math.max(0, Math.round((Date.now() - d.getTime()) / 60000));
  if (min < 1) return 'Ahora';
  if (min < 60) return 'Hace ' + min + ' min';
  const h = Math.round(min / 60);
  if (h < 24) return 'Hace ' + h + ' h';
  const dias = Math.round(h / 24);
  return dias === 1 ? 'Ayer' : 'Hace ' + dias + ' días';
}
function diasHasta(v) {
  const d = aFecha(v);
  if (!d) return null;
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  return Math.round((d - hoy) / 86400000);
}
function iniciales(nombre) {
  return String(nombre || '?').split(/\s+/).filter(Boolean).slice(0, 2).map(p => p[0]).join('').toUpperCase();
}
function enmascarar(dni) { return dni ? '•••• ' + String(dni).slice(-4) : '—'; }
function params() { return new URLSearchParams(window.location.search); }

/* ---------- Badges de estado y riesgo ---------- */
const ESTADOS = {
  PENDIENTE: ['Pendiente', 'b-amber'],
  EN_EVALUACION: ['En evaluación', 'b-blue'],
  OBSERVADA: ['Observada', 'b-red'],
  RECOMENDADA: ['Recomendada', 'b-green'],
  NO_RECOMENDADA: ['No recomendada', 'b-red'],
  APROBADA: ['Aprobada', 'b-green'],
  RECHAZADA: ['Rechazada', 'b-red'],
  DESEMBOLSADA: ['Desembolsada', 'b-teal'],
  VIGENTE: ['Al día', 'b-green'],
  CANCELADO: ['Cancelado', 'b-teal'],
  PENDIENTE_DESEMBOLSO: ['Por desembolsar', 'b-amber'],
  DESEMBOLSO_FALLIDO: ['Desembolso fallido', 'b-red'],
  PAGADA: ['Pagada', 'b-green'],
  VENCIDA: ['Vencida', 'b-red'],
  PROXIMA: ['Próxima', 'b-amber'],
  EXITOSO: ['Exitosa', 'b-green'],
  FALLIDO: ['Fallida', 'b-red']
};
function badge(estado, sobrescribir) {
  const [texto, clase] = sobrescribir || ESTADOS[estado] || [estado, 'b-gray'];
  // Las etiquetas cortas se mantienen en una línea; las largas pueden partirse para no desbordar la pantalla
  const largo = String(texto).length > 24 ? ' largo' : '';
  return `<span class="badge ${clase}${largo}">${esc(texto)}</span>`;
}
const RIESGOS = {
  RIESGO_BAJO: { texto: 'Bajo', clase: 'b-green', css: 'bajo', color: '#16a34a' },
  RIESGO_MEDIO: { texto: 'Medio', clase: 'b-amber', css: 'medio', color: '#d97706' },
  RIESGO_ALTO: { texto: 'Alto', clase: 'b-red', css: 'alto', color: '#dc2626' }
};
function badgeRiesgo(nivel, puntaje) {
  if (!nivel) return '<span class="txt-muted">—</span>';
  const r = RIESGOS[nivel];
  const pts = puntaje !== null && puntaje !== undefined ? ' · ' + puntaje : '';
  return `<span class="badge ${r.clase}">${r.texto}${pts}</span>`;
}

/* ---------- Íconos (Lucide) ---------- */
function icono(nombre) { return `<i data-lucide="${nombre}"></i>`; }
function iconos() { if (window.lucide) window.lucide.createIcons(); }

/* ---------- Avisos flotantes y modal ---------- */
function toast(mensaje, tipo = '') {
  let caja = document.querySelector('.toasts');
  if (!caja) {
    caja = document.createElement('div');
    caja.className = 'toasts';
    caja.setAttribute('aria-live', 'polite');
    document.body.appendChild(caja);
  }
  const t = document.createElement('div');
  t.className = 'toast ' + tipo;
  t.setAttribute('role', tipo === 'error' ? 'alert' : 'status');   // los errores se anuncian de inmediato
  t.title = 'Toca para cerrar';
  t.innerHTML = icono(tipo === 'error' ? 'circle-alert' : 'circle-check') + `<span>${esc(mensaje)}</span>`;
  const quitar = () => t.remove();
  t.addEventListener('click', quitar);
  caja.appendChild(t);
  iconos();
  setTimeout(quitar, tipo === 'error' ? 8000 : 4500);   // los errores permanecen más tiempo
}

/** Muestra un modal de confirmación. Devuelve una promesa con true/false. */
/**
 * Mantiene el foco del teclado dentro de un diálogo (Tab / Shift+Tab giran dentro de él) y, al liberarlo,
 * devuelve el foco al elemento que lo abrió. Devuelve la función que libera.
 */
function atraparFoco(dialogo) {
  const previo = document.activeElement;
  const selector = 'a[href],button:not([disabled]),input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';
  const alTeclear = e => {
    if (e.key !== 'Tab') return;
    const foco = [...dialogo.querySelectorAll(selector)].filter(el => el.offsetParent !== null);
    if (!foco.length) return;
    const primero = foco[0], ultimo = foco[foco.length - 1];
    if (!dialogo.contains(document.activeElement)) { e.preventDefault(); primero.focus(); }
    else if (e.shiftKey && document.activeElement === primero) { e.preventDefault(); ultimo.focus(); }
    else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primero.focus(); }
  };
  document.addEventListener('keydown', alTeclear);
  return () => {
    document.removeEventListener('keydown', alTeclear);
    if (previo && previo.focus && document.contains(previo)) previo.focus();
  };
}

function confirmar({ titulo, html, textoConfirmar = 'Confirmar', claseConfirmar = 'btn-primary' }) {
  return new Promise(resolve => {
    const fondo = document.createElement('div');
    fondo.className = 'modal-back';
    fondo.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modal-titulo">
        <h3 id="modal-titulo">${esc(titulo)}</h3>
        <div>${html || ''}</div>
        <div class="acciones">
          <button type="button" class="btn btn-outline" data-r="0">Cancelar</button>
          <button type="button" class="btn ${claseConfirmar}" data-r="1">${esc(textoConfirmar)}</button>
        </div>
      </div>`;
    let liberar = () => {};
    const alPresionar = e => { if (e.key === 'Escape') cerrar(false); };
    const cerrar = valor => { document.removeEventListener('keydown', alPresionar); liberar(); fondo.remove(); resolve(valor); };
    fondo.addEventListener('click', e => {
      if (e.target === fondo) cerrar(false);
      const b = e.target.closest('[data-r]');
      if (b) cerrar(b.dataset.r === '1');
    });
    document.addEventListener('keydown', alPresionar);
    document.body.appendChild(fondo);
    iconos();
    liberar = atraparFoco(fondo.querySelector('.modal'));
    fondo.querySelector('[data-r="1"]').focus();
  });
}

/** Mensaje de error dentro de un contenedor. */
function mostrarError(contenedor, err) {
  const el = typeof contenedor === 'string' ? document.querySelector(contenedor) : contenedor;
  if (!el) return;
  const detalles = err.detalles && err.detalles.length
    ? '<ul style="margin:6px 0 0;padding-left:18px">' + err.detalles.map(d => `<li>${esc(d)}</li>`).join('') + '</ul>' : '';
  el.innerHTML = `<div class="alert alert-danger">${icono('circle-alert')}<div class="grow"><strong>${esc(err.message)}</strong>${detalles}</div></div>`;
  iconos();
}
function vacio(icon, titulo, texto, accion = '') {
  return `<div class="empty">${icono(icon)}<strong>${esc(titulo)}</strong><p>${esc(texto)}</p>${accion}</div>`;
}

/** Deshabilita un botón mientras dura una acción asíncrona. */
async function conCarga(boton, texto, accion) {
  const original = boton.innerHTML;
  boton.disabled = true;
  boton.classList.add('cargando');
  boton.setAttribute('aria-busy', 'true');
  boton.textContent = texto;
  try { return await accion(); } finally {
    boton.disabled = false; boton.classList.remove('cargando'); boton.removeAttribute('aria-busy');
    boton.innerHTML = original; iconos();
  }
}

/* ---------- Exportar CSV ---------- */
function descargarCSV(nombre, filas) {
  const csv = filas.map(f => f.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = nombre;
  a.click();
  URL.revokeObjectURL(a.href);
}

/* ---------- Excel real (.xlsx) y PDF sin librerías ---------- */
const _CRC = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function _crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = _CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function _zip(archivos) {   // archivos: [{ruta, texto}] → Uint8Array (ZIP sin compresión)
  const enc = new TextEncoder(), partes = [], central = []; let pos = 0;
  const u16 = n => [n & 255, (n >> 8) & 255], u32 = n => [n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255];
  for (const a of archivos) {
    const nombre = enc.encode(a.ruta), datos = enc.encode(a.texto), crc = _crc32(datos);
    const cab = Uint8Array.from([0x50, 0x4B, 3, 4, 20, 0, 0, 8, 0, 0, 0, 0, 0x21, 0, ...u32(crc), ...u32(datos.length), ...u32(datos.length), ...u16(nombre.length), 0, 0]);
    partes.push(cab, nombre, datos);
    central.push(Uint8Array.from([0x50, 0x4B, 1, 2, 20, 0, 20, 0, 0, 8, 0, 0, 0, 0, 0x21, 0, ...u32(crc), ...u32(datos.length), ...u32(datos.length), ...u16(nombre.length), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...u32(pos)]), nombre);
    pos += cab.length + nombre.length + datos.length;
  }
  const tamCentral = central.reduce((t, x) => t + x.length, 0);
  const fin = Uint8Array.from([0x50, 0x4B, 5, 6, 0, 0, 0, 0, ...u16(archivos.length), ...u16(archivos.length), ...u32(tamCentral), ...u32(pos), 0, 0]);
  const todo = [...partes, ...central, fin], salida = new Uint8Array(pos + tamCentral + fin.length); let o = 0;
  for (const x of todo) { salida.set(x, o); o += x.length; }
  return salida;
}
const _xml = v => String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function _col(i) { let s = ''; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; }
/** Descarga un .xlsx real: la primera fila son los encabezados (negrita, fondo y fila fija). Los números quedan como número. */
function descargarExcel(nombre, hoja, filas) {
  const anchos = [];
  const xmlFilas = filas.map((f, r) => `<row r="${r + 1}">` + f.map((v, c) => {
    const ref = _col(c) + (r + 1), vacio = v === null || v === undefined || v === '';
    anchos[c] = Math.min(60, Math.max(anchos[c] || 8, vacio ? 0 : String(v).length + 2));
    if (vacio) return '';
    if (r > 0 && typeof v === 'number' && isFinite(v)) return `<c r="${ref}" s="2"><v>${v}</v></c>`;
    return `<c r="${ref}" t="inlineStr"${r === 0 ? ' s="1"' : ''}><is><t xml:space="preserve">${_xml(v)}</t></is></c>`;
  }).join('') + '</row>').join('');
  const cols = '<cols>' + anchos.map((a, i) => `<col min="${i + 1}" max="${i + 1}" width="${a}" customWidth="1"/>`).join('') + '</cols>';
  const nombreHoja = _xml(String(hoja || 'Reporte').replace(/[\\/?*\[\]:]/g, ' ').slice(0, 31));
  const cab = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const bytes = _zip([
    { ruta: '[Content_Types].xml', texto: cab + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>' },
    { ruta: '_rels/.rels', texto: cab + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>' },
    { ruta: 'xl/workbook.xml', texto: cab + `<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${nombreHoja}" sheetId="1" r:id="rId1"/></sheets></workbook>` },
    { ruta: 'xl/_rels/workbook.xml.rels', texto: cab + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>' },
    { ruta: 'xl/styles.xml', texto: cab + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF3F3FBF"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' },
    { ruta: 'xl/worksheets/sheet1.xml', texto: cab + `<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${cols}<sheetData>${xmlFilas}</sheetData></worksheet>` }
  ]);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  a.download = nombre.endsWith('.xlsx') ? nombre : nombre + '.xlsx';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
/** Abre el diálogo de impresión con un reporte limpio (encabezado + tabla completa): ahí se elige "Guardar como PDF". */
function imprimirTabla(titulo, subtitulo, filas) {
  const [enc, ...cuerpo] = filas;
  const num = v => typeof v === 'number';
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${_xml(titulo)}</title><style>
    @page { size: A4 landscape; margin: 14mm 12mm; }
    body { font: 11px/1.4 "Plus Jakarta Sans", Arial, sans-serif; color: #12142e; margin: 0; }
    header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 3px solid #3f3fbf; padding-bottom: 8px; margin-bottom: 12px; }
    h1 { font-size: 20px; margin: 0; } p { margin: 2px 0 0; color: #5b6080; } .marca { font-weight: 800; color: #3f3fbf; font-size: 14px; }
    table { width: 100%; border-collapse: collapse; } th { background: #3f3fbf; color: #fff; text-align: left; padding: 6px 7px; font-size: 10px; text-transform: uppercase; letter-spacing: .04em; }
    td { padding: 5px 7px; border-bottom: 1px solid #e3e6f2; vertical-align: top; } tr:nth-child(even) td { background: #f7f8fc; } td.n { text-align: right; font-variant-numeric: tabular-nums; }
    thead { display: table-header-group; } tr { page-break-inside: avoid; } footer { margin-top: 10px; color: #5b6080; font-size: 10px; }
  </style></head><body>
    <header><div><h1>${_xml(titulo)}</h1><p>${_xml(subtitulo || '')}</p></div><div style="text-align:right"><div class="marca">Crédito Ágil</div><p>Generado el ${_xml(new Date().toLocaleString('es-PE'))}</p></div></header>
    <table><thead><tr>${enc.map(h => `<th>${_xml(h)}</th>`).join('')}</tr></thead><tbody>${cuerpo.map(f => '<tr>' + f.map(v => `<td${num(v) ? ' class="n"' : ''}>${_xml(num(v) ? v.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : (v ?? ''))}</td>`).join('') + '</tr>').join('')}</tbody></table>
    <footer>${cuerpo.length} registro(s). Proyecto académico: los datos de Buró, SBS y pagos son simulados.</footer></body></html>`;
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(f);
  f.contentDocument.open(); f.contentDocument.write(html); f.contentDocument.close();
  setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 2000); }, 250);
}

/* ---------- Tablas responsivas: cada celda recibe su encabezado para verse como tarjeta en móvil ---------- */
function etiquetarTablas(raiz) {
  (raiz || document).querySelectorAll('table.table').forEach(t => {
    const hs = [...t.querySelectorAll('thead th')].map(h => h.textContent.trim());
    if (!hs.length) return;
    t.querySelectorAll('tbody tr').forEach(tr => {
      [...tr.children].forEach((td, i) => { if (td.colSpan <= 1 && hs[i] && td.dataset.label !== hs[i]) td.dataset.label = hs[i]; });
    });
  });
}
document.addEventListener('DOMContentLoaded', () => {
  etiquetarTablas();
  new MutationObserver(() => etiquetarTablas()).observe(document.body, { childList: true, subtree: true });
});

/* ---------- Paginación en el navegador ---------- */
function paginar(lista, pagina, tamanio) {
  const total = Math.max(1, Math.ceil(lista.length / tamanio));
  const p = Math.min(Math.max(1, pagina), total);
  return { items: lista.slice((p - 1) * tamanio, p * tamanio), pagina: p, total };
}
function htmlPager(pag) {
  // Muestra como máximo 7 botones: 1 … actual-1 actual actual+1 … último
  const numeros = [];
  for (let i = 1; i <= pag.total; i++) {
    if (i === 1 || i === pag.total || Math.abs(i - pag.pagina) <= 1 || pag.total <= 7) numeros.push(i);
    else if (numeros[numeros.length - 1] !== '…') numeros.push('…');
  }
  let html = `<div class="pager"><button type="button" data-pag="${pag.pagina - 1}" ${pag.pagina <= 1 ? 'disabled' : ''} aria-label="Anterior">‹</button>`;
  numeros.forEach(n => {
    html += n === '…'
      ? '<button type="button" disabled>…</button>'
      : `<button type="button" data-pag="${n}" class="${n === pag.pagina ? 'activo' : ''}">${n}</button>`;
  });
  return html + `<button type="button" data-pag="${pag.pagina + 1}" ${pag.pagina >= pag.total ? 'disabled' : ''} aria-label="Siguiente">›</button></div>`;
}

/** Conecta los botones de un paginador a una función. */
function alPaginar(contenedor, accion) {
  const el = typeof contenedor === 'string' ? document.querySelector(contenedor) : contenedor;
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-pag]');
    if (b && !b.disabled) accion(Number(b.dataset.pag));
  });
}

/* ---------- Layout: barra lateral y cabecera según el rol ---------- */
const ROL_TEXTO = {
  ROLE_CLIENTE: 'Cliente',
  ROLE_ANALISTA: 'Analista de crédito',
  ROLE_APROBADOR: 'Aprobador del comité',
  ROLE_ADMIN: 'Administrador'
};
const MENUS = {
  ROLE_CLIENTE: {
    items: [
      ['--', 'Mi crédito'],
      ['inicio', 'layout-grid', 'Mi resumen', 'cliente/inicio.html'],
      ['simulador', 'calculator', 'Simulador', 'cliente/simulador.html', 'Nuevo'],
      ['nueva', 'file-plus-2', 'Nueva solicitud', 'cliente/nueva-solicitud.html'],
      ['seguimiento', 'git-commit-horizontal', 'Seguimiento', 'cliente/seguimiento.html'],
      ['prestamo', 'credit-card', 'Préstamo y pagos', 'cliente/prestamo.html'],
      ['--', 'Mi cuenta'],
      ['perfil', 'user-round', 'Historial y perfil', 'cliente/perfil.html'],
    ],
    ayuda: ['¿Necesitas ayuda?', 'Escríbenos por el centro de soporte.']
  },
  ROLE_ANALISTA: {
    sesion: 'Analista de crédito',
    items: [
      ['panel', 'layout-grid', 'Panel principal', 'analista/panel.html'],
      ['cliente', 'search', 'Buscar cliente', 'analista/cliente.html'],
    ],
    ayuda: ['¿Necesitas ayuda?', 'Consulta la guía de evaluación y políticas de crédito.']
  },
  ROLE_APROBADOR: {
    sesion: 'Comité de crédito',
    items: [
      ['panel', 'layout-grid', 'Panel del comité', 'aprobador/panel.html'],
      ['decididas', 'gavel', 'Decisiones', 'aprobador/panel.html?vista=decididas'],
    ],
    ayuda: ['¿Necesitas ayuda?', 'Consulta la guía de evaluación y políticas de crédito.']
  },
  ROLE_ADMIN: {
    titulo: 'Administración',
    items: [
      ['panel', 'layout-grid', 'Panel de administración', 'admin/panel.html'],
      ['reportes', 'chart-column', 'Reportes gerenciales', 'admin/reportes.html'],
      ['gerencia', 'gavel', 'Decisiones de Gerencia', 'aprobador/panel.html'],
      ['usuarios', 'users', 'Usuarios y roles', 'admin/usuarios.html'],
      ['desembolsos', 'send', 'Desembolsos', 'admin/desembolsos.html'],
      ['prestamos', 'landmark', 'Préstamos y pagos', 'admin/prestamos.html'],
      ['auditoria', 'shield-check', 'Auditoría e integraciones', 'admin/auditoria.html'],
    ],
    ayuda: ['Entorno académico', 'Buró, SBS y pasarela usan datos ficticios.']
  }
};

/**
 * Verifica la sesión y el rol, y dibuja la barra lateral y la cabecera.
 * Devuelve el usuario o null si redirige.
 */
/**
 * Menú lateral deslizable en tableta y móvil (≤ 1024 px): botón de hamburguesa, fondo oscuro,
 * cierre con Esc, al tocar el fondo, al elegir una opción o al ensanchar la ventana.
 */
function configurarMenuMovil() {
  const app = document.querySelector('.app');
  const boton = document.getElementById('menu-btn');
  const panel = document.getElementById('sidebar');
  if (!app || !boton || !panel) return;
  if (!document.getElementById('nav-fondo')) app.insertAdjacentHTML('beforeend', '<div class="nav-fondo" id="nav-fondo"></div>');
  const estaAbierto = () => app.classList.contains('nav-abierto');
  const abrir = () => {
    app.classList.add('nav-abierto'); document.documentElement.classList.add('nav-bloqueo');
    boton.setAttribute('aria-expanded', 'true'); boton.setAttribute('aria-label', 'Cerrar menú');
    const primero = panel.querySelector('.nav a'); if (primero) setTimeout(() => primero.focus(), 60);
  };
  const cerrar = (devolverFoco = true) => {
    app.classList.remove('nav-abierto'); document.documentElement.classList.remove('nav-bloqueo');
    boton.setAttribute('aria-expanded', 'false'); boton.setAttribute('aria-label', 'Abrir menú');
    if (devolverFoco) boton.focus();
  };
  boton.addEventListener('click', () => (estaAbierto() ? cerrar() : abrir()));
  document.getElementById('nav-fondo').addEventListener('click', () => cerrar());
  panel.addEventListener('click', e => { if (e.target.closest('.nav a')) cerrar(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && estaAbierto()) cerrar(); });
  window.matchMedia('(min-width: 1025px)').addEventListener('change', e => { if (e.matches && estaAbierto()) cerrar(false); });
}

/**
 * Red de seguridad de accesibilidad: todo campo sin nombre recibe un aria-label tomado de su
 * placeholder, su título o su primera opción, para que los lectores de pantalla lo identifiquen.
 */
function nombrarControles(raiz = document) {
  raiz.querySelectorAll('input:not([type=hidden]):not([type=file]), select, textarea').forEach(el => {
    const tiene = el.getAttribute('aria-label') || el.getAttribute('aria-labelledby') || el.title || el.closest('label')
      || (el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`));
    if (tiene) return;
    const texto = el.getAttribute('placeholder') || (el.tagName === 'SELECT' && el.options[0] && el.options[0].text) || '';
    if (texto) el.setAttribute('aria-label', texto.replace(/[·•].*$/, '').trim());
  });
}

function iniciarPagina({ rol, activo, titulo, subtitulo, saludo }) {
  const usuario = Auth.usuario();
  if (!Auth.token() || !usuario) {
    window.location.href = base() + 'index.html';
    return null;
  }
  if (rol && ![].concat(rol).includes(usuario.rol)) {
    window.location.href = base() + (RUTA_INICIO[usuario.rol] || 'index.html');
    return null;
  }
  const menu = MENUS[usuario.rol];
  const nombre = usuario.nombres + ' ' + usuario.apellidos;

  document.getElementById('sidebar').innerHTML = `
    <div class="brand">
      <div class="brand-logo">${icono('shield-check')}</div>
      <div><div class="brand-name">Crédito Ágil</div><div class="brand-sub">Plataforma académica</div></div>
    </div>
    ${menu.sesion ? `<div class="side-session"><small>Sesión activa</small><strong>${esc(menu.sesion)}</strong></div>` : ''}
    ${menu.titulo ? `<div class="nav-title">${esc(menu.titulo)}</div>` : ''}
    <nav class="nav" aria-label="Menú principal">
      ${menu.items.map(([id, ic, texto, ruta, chip]) => id === '--'
        ? `<div class="nav-grupo" role="presentation">${esc(ic)}</div>`
        : `<a href="${base()}${ruta}" class="${id === activo ? 'activo' : ''}" ${id === activo ? 'aria-current="page"' : ''}>${icono(ic)}<span class="nav-texto">${esc(texto)}</span>${chip ? `<span class="nav-chip">${esc(chip)}</span>` : ''}</a>`).join('')}
    </nav>
    <div class="side-help">${icono('circle-help')}<strong>${esc(menu.ayuda[0])}</strong>${esc(menu.ayuda[1])}</div>
    <button type="button" class="side-salir" id="btn-salir" aria-label="Cerrar sesión">${icono('log-out')}Cerrar sesión</button>`;

  document.getElementById('topbar').innerHTML = `
    <div class="topbar-izq">
      <button type="button" class="menu-btn" id="menu-btn" aria-label="Abrir menú" aria-expanded="false" aria-controls="sidebar">${icono('menu')}</button>
      <div><h1>${saludo ? 'Bienvenido, ' + esc(String(usuario.nombres).split(' ')[0]) : esc(titulo)}</h1>${subtitulo && !saludo ? `<p>${esc(subtitulo)}</p>` : ''}</div>
    </div>
    <div class="topbar-right">
      <div class="notif-wrap">
        <button type="button" class="icon-circle" id="btn-notif" aria-label="Notificaciones" aria-haspopup="true" aria-expanded="false" aria-controls="notif-panel">${icono('bell')}<span class="notif-punto" id="notif-cont" hidden>0</span></button>
        <div class="notif-panel" id="notif-panel" role="region" aria-label="Notificaciones" hidden></div>
      </div>
      <div class="user-chip"><div><strong title="${esc(nombre)}">${esc(nombre)}</strong><small title="${esc(usuario.email || '')}">${esc(usuario.email || ROL_TEXTO[usuario.rol])}</small></div><span class="avatar">${esc(iniciales(nombre))}</span></div>
    </div>`;
  configurarMenuMovil();

  document.getElementById('btn-salir').addEventListener('click', () => {
    Auth.salir();
    window.location.href = base() + 'index.html';
  });
  document.body.dataset.rol = usuario.rol;   // el CSS aplica el color de acento del rol
  document.title = titulo + ' · Crédito Ágil';
  const contenido = document.querySelector('.content');
  if (contenido) {
    if (!contenido.id) contenido.id = 'contenido';   // nunca se pisa un id que la página ya use
    contenido.setAttribute('tabindex', '-1');
    if (!document.querySelector('.saltar')) document.body.insertAdjacentHTML('afterbegin', `<a class="saltar" href="#${contenido.id}">Saltar al contenido</a>`);
  }
  nombrarControles();
  iconos();
  Notificaciones.iniciar(usuario);
  return usuario;
}

/* =====================================================================
   Documentos de sustento: boleta de pago (ingresos) y recibo de luz, agua o gas (domicilio)
   ===================================================================== */
const TIPOS_DOC = {
  BOLETA_PAGO: { nombre: 'Boleta de pago', icono: 'receipt-text', ayuda: 'Respalda tu ingreso mensual (últimos 3 meses)' },
  RECIBO_SERVICIO: { nombre: 'Recibo de luz, agua o gas', icono: 'house', ayuda: 'Respalda tu domicilio (emitido hace 3 meses como máximo)' }
};
const ESTADOS_DOC = {
  PENDIENTE: ['En revisión', 'b-amber'],
  VALIDADO: ['Validado', 'b-green'],
  RECHAZADO: ['Rechazado', 'b-red'],
  REQUIERE_INFORMACION: ['Requiere información', 'b-blue']
};
const SERVICIOS = { LUZ: 'Luz', AGUA: 'Agua', GAS: 'Gas' };
const COINCIDENCIA = {
  COINCIDE: ['Dirección coincide', 'b-green'], PARCIAL: ['Coincidencia parcial', 'b-amber'],
  NO_COINCIDE: ['Dirección no coincide', 'b-red'], SIN_DATOS: ['Sin datos para comparar', 'b-gray']
};
const DOC_MAX_MB = 5;

function badgeDoc(estado) { return badge(null, ESTADOS_DOC[estado] || [estado, 'b-gray']); }

function tamanoArchivo(bytes) {
  if (!bytes && bytes !== 0) return '—';
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(0) + ' KB';
  return (bytes / 1024 / 1024).toFixed(1) + ' MB';
}

/** Validación previa en el navegador (el backend vuelve a validar el contenido real). */
function validarArchivo(archivo) {
  if (!archivo) return 'Selecciona un archivo.';
  const nombre = archivo.name.toLowerCase();
  const tipoOk = ['application/pdf', 'image/jpeg', 'image/png'].includes(archivo.type) || /\.(pdf|jpe?g|png)$/.test(nombre);
  if (!tipoOk) return 'Solo se aceptan archivos PDF, JPG o PNG.';
  if (archivo.size > DOC_MAX_MB * 1024 * 1024) return `El archivo supera los ${DOC_MAX_MB} MB.`;
  if (archivo.size === 0) return 'El archivo está vacío.';
  return null;
}

function documentosValidados(docs) {
  return Object.keys(TIPOS_DOC).every(t => (docs || []).some(d => d.tipo === t && d.estado === 'VALIDADO'));
}

/**
 * Modal con formulario. Devuelve un objeto {campo: valor} leído ANTES de cerrar, o null si se cancela.
 * validar(datos) puede devolver un texto de error para impedir el envío.
 */
function formularioModal({ titulo, html, textoConfirmar = 'Guardar', claseConfirmar = 'btn-primary', ancho = 560, validar, alMostrar, sinCancelar = false }) {
  return new Promise(resolve => {
    const fondo = document.createElement('div');
    fondo.className = 'modal-back';
    fondo.innerHTML = `
      <form class="modal" role="dialog" aria-modal="true" style="width:min(${ancho}px,100%);max-height:calc(100vh - 32px);overflow:auto" novalidate>
        <h3>${esc(titulo)}</h3>
        <div>${html}</div>
        <div data-error style="margin-top:10px"></div>
        <div class="acciones">
          ${sinCancelar ? '' : '<button type="button" class="btn btn-outline" data-cancelar>Cancelar</button>'}
          <button type="submit" class="btn ${claseConfirmar}">${esc(textoConfirmar)}</button>
        </div>
      </form>`;
    const form = fondo.querySelector('form');
    let liberar = () => {};
    const cerrar = valor => { liberar(); fondo.remove(); document.removeEventListener('keydown', esc_); resolve(valor); };
    function esc_(e) { if (e.key === 'Escape') cerrar(null); }
    fondo.addEventListener('click', e => { if (e.target === fondo || e.target.closest('[data-cancelar]')) cerrar(null); });
    form.addEventListener('submit', e => {
      e.preventDefault();
      const datos = {};
      form.querySelectorAll('[name]').forEach(el => {
        if (el.type === 'radio') { if (el.checked) datos[el.name] = el.value; }
        else if (el.type === 'checkbox') datos[el.name] = el.checked;
        else datos[el.name] = el.value.trim();
      });
      const error = validar ? validar(datos) : null;
      if (error) { mostrarError(form.querySelector('[data-error]'), new ApiError(400, { error })); return; }
      cerrar(datos);
    });
    document.addEventListener('keydown', esc_);
    document.body.appendChild(fondo);
    iconos();
    liberar = atraparFoco(form);
    if (alMostrar) alMostrar(form);   // permite enlazar eventos propios del contenido (p. ej. cambiar de pestaña)
    const primero = form.querySelector('input, select, textarea');
    if (primero) primero.focus();
  });
}

/** Campos de datos del documento (los usa el cliente al declararlos y el revisor al confirmarlos). */
function camposDatosDocumento(tipo, d = {}) {
  const v = x => esc(x === null || x === undefined ? '' : x);
  if (tipo === 'BOLETA_PAGO') {
    return `<div class="form-grid">
      <div class="field"><label>Periodo de pago</label><input class="input" type="month" name="periodo" value="${v(d.periodo)}"></div>
      <div class="field"><label>Neto a pagar (S/)</label><input class="input" type="number" step="0.01" min="0" name="montoDocumento" value="${v(d.montoDocumento)}"></div>
      <div class="field"><label>Empleador</label><input class="input" name="empleador" maxlength="150" value="${v(d.empleador)}"></div>
      <div class="field"><label>Trabajador (como figura)</label><input class="input" name="titularDocumento" maxlength="150" value="${v(d.titularDocumento)}"></div>
    </div>`;
  }
  return `<div class="form-grid">
      <div class="field"><label>Servicio</label><select class="input" name="tipoServicio">
        <option value="">Seleccionar…</option>${Object.entries(SERVICIOS).map(([k, t]) => `<option value="${k}" ${d.tipoServicio === k ? 'selected' : ''}>${t}</option>`).join('')}</select></div>
      <div class="field"><label>Fecha de emisión</label><input class="input" type="date" name="fechaEmision" value="${v(d.fechaEmision)}"></div>
    </div>
    <div class="field" style="margin-top:10px"><label>Dirección del suministro (como figura en el recibo)</label>
      <input class="input" name="direccionDocumento" maxlength="300" value="${v(d.direccionDocumento)}"></div>
    <div class="form-grid" style="margin-top:10px">
      <div class="field"><label>Titular del suministro</label><input class="input" name="titularDocumento" maxlength="150" value="${v(d.titularDocumento)}"></div>
      <div class="field"><label>Si no eres tú: parentesco</label><input class="input" name="parentescoTitular" maxlength="60" placeholder="Ej.: madre, cónyuge, arrendador" value="${v(d.parentescoTitular)}"></div>
    </div>
    <label class="check" style="margin-top:10px"><input type="checkbox" name="titularEsTercero" ${d.titularEsCliente === false ? 'checked' : ''}>
      <span>El recibo está a nombre de otra persona</span></label>`;
}

/** Convierte lo capturado en el formulario al formato DatosDocumentoRequest del backend. */
function datosDocumentoDesdeForm(tipo, f) {
  const n = x => (x === '' || x === undefined ? null : x);
  if (tipo === 'BOLETA_PAGO') {
    return { periodo: n(f.periodo), montoDocumento: f.montoDocumento ? Number(f.montoDocumento) : null,
             empleador: n(f.empleador), titularDocumento: n(f.titularDocumento) };
  }
  return { tipoServicio: n(f.tipoServicio), fechaEmision: n(f.fechaEmision), direccionDocumento: n(f.direccionDocumento),
           titularDocumento: n(f.titularDocumento), parentescoTitular: n(f.parentescoTitular),
           titularEsCliente: f.titularEsTercero ? false : null };
}

/** Abre un archivo protegido de la API (PDF o imagen) en un visor, sin salir de la página. */
async function verArchivo(ruta, titulo, subtitulo = '', etiqueta = '') {
  const fondo = document.createElement('div');
  fondo.className = 'modal-back';
  fondo.innerHTML = `
    <div class="modal modal-doc" role="dialog" aria-modal="true" aria-label="${esc(titulo)}">
      <div class="modal-doc-head">
        <div class="grow" style="min-width:0"><h3>${esc(titulo)}</h3><small>${esc(subtitulo)}</small></div>
        ${etiqueta}
        <a class="btn btn-outline btn-sm" data-accion="descargar" href="#" hidden>${icono('download')}Descargar</a>
        <button type="button" class="btn btn-ghost btn-sm" data-accion="cerrar" aria-label="Cerrar">${icono('x')}</button>
      </div>
      <div class="modal-doc-body"><div class="loading" style="padding:60px">Cargando…</div></div>
    </div>`;
  let url = null;
  let liberar = () => {};
  const cerrar = () => { liberar(); fondo.remove(); if (url) URL.revokeObjectURL(url); document.removeEventListener('keydown', alPresionar); };
  function alPresionar(e) { if (e.key === 'Escape') cerrar(); }
  fondo.addEventListener('click', e => { if (e.target === fondo || e.target.closest('[data-accion="cerrar"]')) cerrar(); });
  document.addEventListener('keydown', alPresionar);
  document.body.appendChild(fondo);
  iconos();
  liberar = atraparFoco(fondo.querySelector('.modal'));
  fondo.querySelector('[data-accion="cerrar"]').focus();
  const cuerpo = fondo.querySelector('.modal-doc-body');
  try {
    const r = await api(ruta, { blob: true });
    url = URL.createObjectURL(r.blob);
    cuerpo.innerHTML = r.blob.type.startsWith('image/')
      ? `<img src="${url}" alt="${esc(titulo)}">`
      : `<iframe src="${url}" title="${esc(titulo)}"></iframe>`;
    const descargar = fondo.querySelector('[data-accion="descargar"]');
    descargar.href = url; descargar.download = r.nombre || 'documento.pdf'; descargar.hidden = false;
  } catch (err) {
    cuerpo.innerHTML = '<div style="padding:24px;width:100%"></div>';
    mostrarError(cuerpo.firstElementChild, err);
  }
}

/** Documento adjunto de una solicitud (boleta o recibo). */
function verDocumento(doc) {
  return verArchivo(`/api/documentos/${doc.id}/archivo`, doc.tipoDescripcion,
    `${doc.nombreOriginal} · ${tamanoArchivo(doc.tamanioBytes)}`, badgeDoc(doc.estado));
}

/** Constancia de ingresos verificados (PDF) de una solicitud. */
function verConstanciaIngresos(solicitudId) {
  return verArchivo(`/api/solicitudes/${solicitudId}/constancia-ingresos`, 'Constancia de ingresos verificados',
    'Generada a partir de la boleta de pago validada');
}

async function verHistorial(doc) {
  try {
    const lista = await api(`/api/documentos/${doc.id}/revisiones`);
    await formularioModal({
      titulo: 'Historial · ' + doc.tipoDescripcion, textoConfirmar: 'Cerrar', ancho: 620,
      html: lista.length ? lista.map(r => `<div class="list-item"><span class="grow">
          <strong>${r.estadoAnterior ? badgeDoc(r.estadoAnterior) + ' → ' : ''}${badgeDoc(r.estadoNuevo)}</strong>
          <small>${esc(r.responsable)} · ${fechaHora(r.fecha)}</small>
          ${r.motivo ? `<small>${esc(r.motivo)}</small>` : ''}
          ${r.alertas ? `<small style="color:var(--amber)">Alertas: ${esc(r.alertas)}</small>` : ''}</span></div>`).join('')
        : '<p class="txt-muted">Sin movimientos.</p>'
    });
  } catch (err) { toast(err.message, 'error'); }
}

function htmlDatosDocumento(d) {
  const filas = [];
  if (d.tipo === 'BOLETA_PAGO') {
    if (d.periodo) filas.push(['Periodo', d.periodo]);
    if (d.montoDocumento) filas.push(['Neto', soles(d.montoDocumento)]);
    if (d.empleador) filas.push(['Empleador', d.empleador]);
  } else {
    if (d.tipoServicio) filas.push(['Servicio', SERVICIOS[d.tipoServicio]]);
    if (d.fechaEmision) filas.push(['Emisión', fecha(d.fechaEmision)]);
    if (d.direccionDocumento) filas.push(['Dirección', d.direccionDocumento]);
  }
  if (d.titularDocumento) filas.push(['Titular', d.titularDocumento + (d.titularEsCliente === false ? ` (tercero${d.parentescoTitular ? ': ' + d.parentescoTitular : ''})` : '')]);
  if (!filas.length) return '<small class="txt-muted">Aún no se registraron los datos del documento.</small>';
  return `<div class="facts doc-datos">${filas.map(([k, v]) => `<div class="fact"><small>${k}</small><strong style="font-size:13px">${esc(v)}</strong></div>`).join('')}</div>`
    + (d.coincidenciaDireccion ? `<div style="margin-top:6px">${badge(null, COINCIDENCIA[d.coincidenciaDireccion])}${d.similitudDireccion !== null ? ` <small class="txt-muted">similitud ${d.similitudDireccion}%</small>` : ''}</div>` : '');
}

/**
 * Lista de documentos de una solicitud.
 *   modo 'lectura'  -> ver (aprobador)
 *   modo 'revisor'  -> ver + revisar (analista / administrador)
 *   modo 'cliente'  -> ver + completar datos + reemplazar los observados
 */
function panelDocumentos(contenedor, docs, { modo = 'lectura', solicitudId, editable = true, alCambiar } = {}) {
  if (modo === 'analista') modo = 'revisor';
  const el = typeof contenedor === 'string' ? document.querySelector(contenedor) : contenedor;
  if (!el) return;
  const lista = docs || [];
  const faltantes = Object.keys(TIPOS_DOC).filter(t => !lista.some(d => d.tipo === t));
  const corregible = d => ['PENDIENTE', 'RECHAZADO', 'REQUIERE_INFORMACION'].includes(d.estado);
  const inputArchivo = tipo => `<label class="btn btn-primary btn-sm" style="position:relative;overflow:hidden">${icono('upload')}Subir nuevo archivo
      <input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" data-reemplazar="${tipo}"
             style="position:absolute;inset:0;opacity:0;cursor:pointer"></label>`;

  const items = lista.map(d => {
    const t = TIPOS_DOC[d.tipo] || { icono: 'file-text' };
    const clase = d.estado === 'VALIDADO' ? 'validado' : ['RECHAZADO', 'REQUIERE_INFORMACION'].includes(d.estado) ? 'rechazado' : '';
    const obs = d.observacion ? `<div class="alert ${d.estado === 'VALIDADO' ? 'alert-info' : 'alert-danger'}" style="padding:8px 12px">${icono('message-square')}<span>${esc(d.observacion)}</span></div>` : '';
    const reglas = (modo !== 'lectura' && d.estado !== 'VALIDADO' && (d.bloqueos.length || d.alertas.length))
      ? `<div class="alert alert-warn" style="padding:8px 12px">${icono('triangle-alert')}<div class="grow">
          ${d.bloqueos.map(b => `<div><strong>Impide validar:</strong> ${esc(b)}</div>`).join('')}
          ${d.alertas.map(a => `<div>Revisar: ${esc(a)}</div>`).join('')}</div></div>` : '';
    let acciones = d.archivoDisponible
      ? `<button type="button" class="btn btn-outline btn-sm" data-ver="${d.id}">${icono('eye')}Ver documento</button>`
      : `<span class="txt-muted" style="font-size:12px">Archivo eliminado por política de conservación</span>`;
    acciones += `<button type="button" class="btn btn-ghost btn-sm" data-historial="${d.id}">${icono('history')}Historial</button>`;
    if (modo === 'revisor' && editable) acciones += `<button type="button" class="btn btn-primary btn-sm" data-revisar="${d.id}">${icono('clipboard-check')}Revisar</button>`;
    if (modo === 'cliente' && editable && corregible(d)) acciones += `<button type="button" class="btn btn-outline btn-sm" data-datos="${d.id}">${icono('pencil')}Completar datos</button>`;
    if (modo === 'cliente' && editable && ['RECHAZADO', 'REQUIERE_INFORMACION'].includes(d.estado)) acciones += inputArchivo(d.tipo);
    const verificado = d.verificadoPor ? `<span>${icono('user-check')}Revisado por ${esc(d.verificadoPor)} · ${fechaHora(d.fechaVerificacion)}</span>` : '';
    return `<div class="doc-item ${clase}">
      <div class="doc-top"><div class="doc-ico">${icono(t.icono)}</div>
        <div class="doc-info"><div class="doc-titulo"><strong>${esc(d.tipoDescripcion)}</strong>${badgeDoc(d.estado)}</div>
          <small>${esc(d.finalidad || '')}</small></div></div>
      <div class="doc-meta"><span>${icono('paperclip')}${esc(d.nombreOriginal)} · ${tamanoArchivo(d.tamanioBytes)} · subido ${hace(d.fechaSubida)}</span>${verificado}</div>
      ${htmlDatosDocumento(d)}${reglas}${obs}
      <div class="doc-acciones">${acciones}</div></div>`;
  });
  faltantes.forEach(t => {
    const tipo = TIPOS_DOC[t];
    items.push(`<div class="doc-item rechazado"><div class="doc-top"><div class="doc-ico">${icono(tipo.icono)}</div>
      <div class="doc-info"><div class="doc-titulo"><strong>${tipo.nombre}</strong>${badge(null, ['Falta', 'b-red'])}</div><small>No se adjuntó este documento.</small></div></div>
      ${modo === 'cliente' && editable ? `<div class="doc-acciones">${inputArchivo(t)}</div>` : ''}</div>`);
  });

  const validados = lista.filter(d => d.estado === 'VALIDADO').length;
  const todos = documentosValidados(lista);
  el.innerHTML = `<div class="doc-resumen" style="margin-bottom:10px;color:${todos ? 'var(--green)' : 'var(--amber)'}">
      ${icono(todos ? 'shield-check' : 'shield-alert')}${validados} de ${Object.keys(TIPOS_DOC).length} documentos validados</div>
    <div class="doc-list">${items.join('')}</div>`;
  iconos();

  const porId = id => lista.find(d => String(d.id) === String(id));
  el.querySelectorAll('[data-ver]').forEach(b => b.addEventListener('click', () => verDocumento(porId(b.dataset.ver))));
  el.querySelectorAll('[data-historial]').forEach(b => b.addEventListener('click', () => verHistorial(porId(b.dataset.historial))));

  // Revisor: confirma los datos del documento y decide
  el.querySelectorAll('[data-revisar]').forEach(b => b.addEventListener('click', async () => {
    const d = porId(b.dataset.revisar);
    const f = await formularioModal({
      titulo: 'Revisar · ' + d.tipoDescripcion, textoConfirmar: 'Registrar revisión', ancho: 640,
      html: `<p class="txt-muted" style="margin-bottom:10px">Confirma o corrige lo que figura en el documento. El sistema calcula la
          vigencia y compara la dirección, pero <strong>la decisión es tuya</strong>.</p>
        ${camposDatosDocumento(d.tipo, d)}
        <div class="opcion-radio" style="margin-top:14px" role="radiogroup" aria-label="Resultado">
          <label><input type="radio" name="estado" value="VALIDADO"><span><strong>Validar</strong><small>Documento conforme</small></span></label>
          <label><input type="radio" name="estado" value="REQUIERE_INFORMACION"><span><strong>Pedir información</strong><small>Documento actualizado o evidencia</small></span></label>
          <label><input type="radio" name="estado" value="RECHAZADO"><span><strong>Rechazar</strong><small>No corresponde</small></span></label>
        </div>
        <div class="field" style="margin-top:12px"><label>Motivo / justificación</label>
          <textarea class="input" name="observacion" maxlength="500" placeholder="Obligatorio al rechazar, pedir información o validar con alertas"></textarea></div>`,
      validar: x => !x.estado ? 'Selecciona el resultado de la revisión.'
        : (x.estado !== 'VALIDADO' && x.observacion.length < 10) ? 'Escribe el motivo (mínimo 10 caracteres).' : null
    });
    if (!f) return;
    try {
      await api(`/api/documentos/${d.id}/verificacion`, { method: 'PUT',
        body: { estado: f.estado, observacion: f.observacion, datos: datosDocumentoDesdeForm(d.tipo, f) } });
      toast('Revisión registrada', 'ok');
      if (alCambiar) alCambiar();
    } catch (err) { toast(err.message, 'error'); if (alCambiar) alCambiar(); }
  }));

  // Cliente: declara los datos de su documento
  el.querySelectorAll('[data-datos]').forEach(b => b.addEventListener('click', async () => {
    const d = porId(b.dataset.datos);
    const f = await formularioModal({ titulo: 'Datos de tu ' + d.tipoDescripcion.toLowerCase(), html: camposDatosDocumento(d.tipo, d) });
    if (!f) return;
    try {
      await api(`/api/solicitudes/${solicitudId}/documentos/${d.tipo}/datos`, { method: 'PUT', body: datosDocumentoDesdeForm(d.tipo, f) });
      toast('Datos enviados. El analista revisará tu documento.', 'ok');
      if (alCambiar) alCambiar();
    } catch (err) { toast(err.message, 'error'); }
  }));

  // Cliente: sube un archivo nuevo
  el.querySelectorAll('[data-reemplazar]').forEach(input => input.addEventListener('change', async () => {
    const archivo = input.files[0];
    const error = validarArchivo(archivo);
    if (error) { toast(error, 'error'); input.value = ''; return; }
    const fd = new FormData();
    fd.append('archivo', archivo);
    try {
      await api(`/api/solicitudes/${solicitudId}/documentos/${input.dataset.reemplazar}`, { method: 'POST', body: fd });
      toast('Documento enviado. El analista lo revisará nuevamente.', 'ok');
      if (alCambiar) alCambiar();
    } catch (err) { toast(err.message, 'error'); input.value = ''; }
  }));
}

/* ---------- Verificaciones del cliente: identidad, ingresos y domicilio por separado ---------- */
const ESTADOS_IDENTIDAD = {
  PENDIENTE: ['Pendiente', 'b-amber'], VERIFICADO: ['Verificada', 'b-green'],
  RECHAZADO: ['No coincide', 'b-red'], ERROR_CONSULTA: ['Error de consulta', 'b-gray']
};
const ESTADOS_RESPALDO = {
  SIN_DATOS: ['Sin datos', 'b-gray'], DECLARADO: ['Solo declarado', 'b-gray'], EN_REVISION: ['En revisión', 'b-amber'],
  VERIFICADO: ['Verificado', 'b-green'], OBSERVADO: ['Observado', 'b-red']
};

/** tecnico = true (analista): muestra también el proveedor; el cliente solo ve el mensaje y la fecha. */
function htmlVerificaciones(v, tecnico = false) {
  const id = v.identidad;
  const fila = (ic, titulo, estadoBadge, detalle) => `<div class="list-item"><span class="ico-box">${icono(ic)}</span>
      <span class="grow"><strong>${titulo}</strong><small>${detalle}</small></span>${estadoBadge}</div>`;
  return fila('id-card', 'Identidad',
      id ? badge(null, ESTADOS_IDENTIDAD[id.estado]) + (id.modoPrueba ? ' ' + badge(null, ['PRUEBA', 'b-purple']) : '') : badge(null, ['Pendiente', 'b-amber']),
      id ? esc(id.mensajeCliente) + ` <span class="txt-muted">· ${tecnico && id.proveedor ? esc(id.proveedor) + ' · ' : ''}${fechaHora(id.fechaConsulta)}</span>` : 'Aún no se consultó.')
    + fila('wallet', 'Ingresos', badge(null, ESTADOS_RESPALDO[v.estadoIngresos]), 'Respaldo: boleta de pago de tu última solicitud')
    + fila('house', 'Domicilio', badge(null, ESTADOS_RESPALDO[v.estadoDomicilio]),
      'Declarado: ' + esc(v.domicilioDeclarado || 'no registrado') + ' · respaldo: recibo de luz, agua o gas');
}

/* ---------- Perú: catálogo de departamentos y entidades (CCI) ---------- */
let _catalogoPeru = null;
async function catalogoPeru() {
  if (!_catalogoPeru) _catalogoPeru = await api('/api/catalogos/peru');
  return _catalogoPeru;
}

async function llenarDepartamentos(select, seleccionado) {
  const cat = await catalogoPeru();
  select.innerHTML = '<option value="">Selecciona…</option>' + cat.departamentos
    .map(d => `<option value="${esc(d)}" ${d === seleccionado ? 'selected' : ''}>${esc(d)}</option>`).join('');
}

/** Banco según los 3 primeros dígitos del CCI (lista de códigos de entidades del BCRP). */
async function entidadDeCci(cci) {
  const limpio = (cci || '').replace(/[\s-]/g, '');
  if (limpio.length < 3) return null;
  const cat = await catalogoPeru();
  const e = cat.entidadesCci.find(x => x.codigo === limpio.slice(0, 3));
  return e ? e.nombre : null;
}

/** Requisitos de la pasarela antes del desembolso. */
function htmlRequisitosDesembolso(v) {
  return `<div class="stack" style="gap:6px">${v.requisitos.map(r => `
    <div class="row" style="gap:10px;align-items:flex-start;font-size:13px">
      <span style="color:${r.cumple ? 'var(--green)' : 'var(--red)'}">${icono(r.cumple ? 'circle-check' : 'circle-x')}</span>
      <span class="grow"><strong>${esc(r.descripcion)}</strong><br><small class="txt-muted">${esc(r.detalle)}</small></span>
    </div>`).join('')}</div>`;
}

/* ---------- Política de crédito: tope según sueldo, rango del comité y reglas automáticas ---------- */
let _politica = null;
async function politicaCredito() {
  if (!_politica) _politica = await api('/api/catalogos/politica-credito');
  return _politica;
}

/** Monto máximo que se puede pedir con ese sueldo mensual (misma regla que el backend). */
function topeSegunSueldo(politica, ingreso) {
  const sueldo = Number(ingreso);
  if (!(sueldo > 0)) return { tope: 0, veces: 0 };
  let veces = Number(politica.topePorIngreso[0].multiplo);
  politica.topePorIngreso.forEach(t => { if (sueldo >= Number(t.ingresoDesde)) veces = Number(t.multiplo); });
  return { tope: Math.min(Number(politica.montoMaximo), Math.floor(sueldo * veces * 100) / 100), veces };
}

/** 'COMITE' si el monto está en el rango del comité; 'GERENCIA' si lo supera. */
function nivelAprobacion(politica, monto) {
  return Number(monto) <= Number(politica.comiteMontoMaximo) ? 'COMITE' : 'GERENCIA';
}
const NIVELES_APROBACION = { COMITE: ['Comité', 'b-blue'], GERENCIA: ['Gerencia', 'b-purple'] };

/** Declaración jurada aceptada por el cliente (PDF). */
function verDeclaracionJurada(solicitudId) {
  return verArchivo(`/api/solicitudes/${solicitudId}/declaracion-jurada`, 'Declaración jurada del solicitante',
    'Aceptada electrónicamente al enviar la solicitud');
}

/** true si la decisión la tomó el sistema (aprobación o rechazo automático). */
function esDecisionAutomatica(decision) {
  return !!decision && /^Sistema Autom/i.test(decision.aprobador || '');
}


/* =====================================================================
   Notificaciones: se derivan de los datos que el rol YA puede consultar (sin endpoint nuevo).
   Cada una tiene un id estable (tipo + solicitud + estado); "leída" se guarda solo en este navegador.
   ===================================================================== */
const Notificaciones = (() => {
  let lista = [];
  const clave = u => 'ca_notif_leidas_' + (u && u.id !== undefined ? u.id : u.correo || 'x');
  const leidas = u => { try { return new Set(JSON.parse(localStorage.getItem(clave(u)) || '[]')); } catch (e) { return new Set(); } };
  const guardar = (u, set) => { try { localStorage.setItem(clave(u), JSON.stringify([...set].slice(-200))); } catch (e) { /* sin almacenamiento */ } };

  const TEXTO_ESTADO = {
    EN_EVALUACION: ['info', 'search', 'Tu solicitud está en evaluación'],
    OBSERVADA: ['warn', 'message-square-warning', 'El analista dejó observaciones en tu solicitud'],
    RECOMENDADA: ['info', 'circle-check', 'Tu solicitud fue recomendada y espera la decisión final'],
    NO_RECOMENDADA: ['warn', 'circle-alert', 'Tu solicitud no fue recomendada; el comité la revisará'],
    APROBADA: ['success', 'party-popper', 'Tu solicitud fue aprobada'],
    RECHAZADA: ['danger', 'circle-x', 'Tu solicitud fue rechazada'],
    DESEMBOLSADA: ['success', 'banknote', 'Tu préstamo fue desembolsado']
  };

  async function generar(u) {
    const n = [];
    const intentar = async f => { try { await f(); } catch (e) { /* una fuente que falla no tumba las demás */ } };
    if (u.rol === 'ROLE_CLIENTE') {
      await intentar(async () => {
        (await api('/api/solicitudes')).forEach(s => {
          const t = TEXTO_ESTADO[s.estado];
          if (t) n.push({ id: `S${s.id}-${s.estado}`, tipo: t[0], icono: t[1], titulo: t[2], texto: `${s.codigo} · ${soles(s.monto)}`, enlace: 'cliente/seguimiento.html?id=' + s.id, fecha: s.fechaActualizacion });
        });
      });
      await intentar(async () => {
        (await api('/api/prestamos')).filter(p => p.estado === 'VIGENTE' && p.proximaCuotaFecha).forEach(p => {
          const d = diasHasta(p.proximaCuotaFecha);
          if (d !== null && d <= 7) n.push({ id: `C${p.id}-${p.proximaCuotaFecha}`, tipo: d < 0 ? 'danger' : 'warn', icono: 'calendar-clock',
            titulo: d < 0 ? 'Tienes una cuota vencida' : d === 0 ? 'Tu cuota vence hoy' : `Tu cuota vence en ${d} día(s)`,
            texto: `${p.codigo} · ${soles(p.proximaCuotaMonto)}`, enlace: 'cliente/prestamo.html', fecha: p.proximaCuotaFecha, urgente: true });
        });
      });
    } else if (u.rol === 'ROLE_ANALISTA') {
      await intentar(async () => {
        const todas = await api('/api/solicitudes');
        const pend = todas.filter(s => s.estado === 'PENDIENTE'), obs = todas.filter(s => s.estado === 'EN_EVALUACION');
        if (pend.length) n.push({ id: 'A-pend-' + pend.map(s => s.id).join('.'), tipo: 'info', icono: 'inbox', titulo: `${pend.length} solicitud(es) nueva(s) por evaluar`, texto: 'Abre el panel para iniciar la evaluación', enlace: 'analista/panel.html', fecha: new Date().toISOString(), urgente: true });
        if (obs.length) n.push({ id: 'A-eval-' + obs.map(s => s.id).join('.'), tipo: 'warn', icono: 'search', titulo: `${obs.length} solicitud(es) esperan tu recomendación`, texto: 'Registra tu análisis para enviarlas al comité', enlace: 'analista/panel.html', fecha: new Date().toISOString(), urgente: true });
      });
    } else if (u.rol === 'ROLE_APROBADOR') {
      await intentar(async () => {
        const rec = (await api('/api/solicitudes')).filter(s => ['RECOMENDADA', 'NO_RECOMENDADA'].includes(s.estado));
        if (rec.length) n.push({ id: 'P-dec-' + rec.map(s => s.id).join('.'), tipo: 'info', icono: 'gavel', titulo: `${rec.length} solicitud(es) esperan decisión del comité`, texto: 'Revisa la recomendación del analista', enlace: 'aprobador/panel.html', fecha: new Date().toISOString(), urgente: true });
      });
    } else if (u.rol === 'ROLE_ADMIN') {
      await intentar(async () => {
        const ap = await api('/api/solicitudes?estado=APROBADA');
        if (ap.length) n.push({ id: 'G-des-' + ap.map(s => s.id).join('.'), tipo: 'info', icono: 'banknote', titulo: `${ap.length} solicitud(es) aprobada(s) por desembolsar`, texto: 'Verifica los requisitos y procesa el desembolso', enlace: 'admin/desembolsos.html', fecha: new Date().toISOString(), urgente: true });
      });
    }
    return n.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
  }

  function pintar(u) {
    const vistas = leidas(u);
    const nuevas = lista.filter(x => !vistas.has(x.id));
    const cont = document.getElementById('notif-cont');
    if (cont) { cont.textContent = nuevas.length > 9 ? '9+' : nuevas.length; cont.hidden = !nuevas.length; }
    const btn = document.getElementById('btn-notif');
    if (btn) btn.setAttribute('aria-label', nuevas.length ? `Notificaciones: ${nuevas.length} sin leer` : 'Notificaciones');
    const panel = document.getElementById('notif-panel');
    if (panel) panel.innerHTML = `<div class="notif-cab"><strong>Notificaciones</strong>
        <button type="button" class="btn-link" id="notif-marcar" ${nuevas.length ? '' : 'disabled'}>Marcar como leídas</button></div>` +
      (lista.length ? lista.slice(0, 8).map(x => `<a class="notif-item ${vistas.has(x.id) ? '' : 'nueva'}" href="${base()}${x.enlace}" data-id="${esc(x.id)}">
        <span class="ico-box">${icono(x.icono)}</span><span class="grow"><strong>${esc(x.titulo)}</strong><small>${esc(x.texto)}</small></span></a>`).join('')
        : '<div class="notif-vacio">No tienes notificaciones por ahora.</div>');
    iconos();
  }

  async function iniciar(u) {
    const btn = document.getElementById('btn-notif'), panel = document.getElementById('notif-panel');
    if (!btn) return;
    const cerrar = () => { panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); };
    btn.addEventListener('click', ev => { ev.stopPropagation(); const abrir = panel.hidden; panel.hidden = !abrir; btn.setAttribute('aria-expanded', String(abrir)); });
    document.addEventListener('click', ev => { if (!panel.hidden && !panel.contains(ev.target) && ev.target !== btn) cerrar(); });
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !panel.hidden) { cerrar(); btn.focus(); } });
    panel.addEventListener('click', ev => {
      if (ev.target.closest('#notif-marcar')) { const s = leidas(u); lista.forEach(x => s.add(x.id)); guardar(u, s); pintar(u); }
      const a = ev.target.closest('.notif-item');
      if (a) { const s = leidas(u); s.add(a.dataset.id); guardar(u, s); }
    });
    lista = await generar(u);
    pintar(u);
    document.dispatchEvent(new CustomEvent('notificaciones', { detail: lista }));
  }

  return { iniciar, generar, get lista() { return lista; } };
})();
