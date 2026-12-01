// =====================================================
//  CATEGORÍAS: un archivo JSON por categoría.
//  Para añadir una nueva: crea el archivo en data/ y añádela aquí.
// =====================================================
const CATEGORIAS = [
  { nombre: 'Comer',     archivo: 'data/comer.json',     color: 'var(--color-cat-comer)', icono: 'comer' },
  { nombre: 'Miradores', archivo: 'data/miradores.json', color: 'var(--color-cat-miradores)', icono: 'miradores' },
  { nombre: 'Rutas',     archivo: 'data/rutas.json',     color: 'var(--color-cat-rutas)', icono: 'rutas' },
  { nombre: 'Pueblos',   archivo: 'data/pueblos.json',   color: 'var(--color-cat-pueblos)', icono: 'pueblos' },
  { nombre: 'Playas',    archivo: 'data/playas.json',    color: 'var(--color-cat-playas)', icono: 'playas' },
  { nombre: 'Ocio',      archivo: 'data/ocio.json',      color: 'var(--color-cat-ocio)', icono: 'ocio' }
];
// Iconos de categoría (mismo trazo que los de la navegación). Se dimensionan con font-size.
const ICONOS = {
  comer: '<path d="M7 3v18M4.5 3v5a2.5 2.5 0 0 0 5 0V3M17.5 21V3c-2.2 1.3-3.5 4-3.5 7.5h3.5"/>',
  miradores: '<path d="M2.5 18.5h19M6 15a6 6 0 0 1 12 0M12 4.5v2M5.3 8.3l1.4 1.4M18.7 8.3l-1.4 1.4M6.5 21.5h11"/>',
  rutas: '<path d="m2.5 20 6.5-11 4 6.5 2.5-3.5 6 8z"/><path d="m9 9 1.6 2.6"/>',
  pueblos: '<path d="M3 21V11l5-4 5 4v10M13 21v-7.5l4-3 4 3V21M1.5 21h21M6.5 21v-4h3v4"/>',
  playas: '<path d="M4 12a8 8 0 0 1 16 0zM12 12v6.5"/><path d="M2.5 21c1.6 0 1.6-1 3.2-1s1.6 1 3.2 1 1.6-1 3.2-1 1.6 1 3.2 1 1.6-1 3.2-1 1.6 1 3.2 1"/>',
  ocio: '<path d="M3 8.5V6h18v2.5a2.5 2.5 0 0 0 0 5V18H3v-4.5a2.5 2.5 0 0 0 0-5z"/><path d="M14.5 6v2M14.5 11v2M14.5 16v2"/>',
  todos: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  sitio: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>'
};
const svgIcono = (clave) => `<svg class="ico-cat" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONOS[clave] || ICONOS.sitio}</svg>`;
const REGION = 'Cantabria';
const BBOX_REGION = '-4.9,42.7,-3.1,43.6';   // oeste, sur, este, norte (para predicción y búsqueda)
const RADIOS = [0, 1, 2, 5, 10, 25, 50];      // km (0 = sin límite)
const CLAVE_GUARDADOS = 'vivecantabria:guardados';

const catDe = (cat) => CATEGORIAS.find((c) => c.nombre === cat) || {};
// Un sitio puede tener varios tipos ("tipos": [...]); se acepta también el antiguo "tipo"
const tiposDe = (r) => (Array.isArray(r.tipos) ? r.tipos : r.tipo ? [r.tipo] : []);
const textoTipos = (r) => (tiposDe(r).length ? ': ' + esc(tiposDe(r).join(', ')) : '');
const colorDe = (cat) => catDe(cat).color || 'var(--color-cat-otro)';
const iconoDe = (cat) => svgIcono(catDe(cat).icono);

// ---------- Utilidades ----------
const $ = (s) => document.querySelector(s);

// La barra fija gana sombra en cuanto se baja un poco (se actualiza junto con la navegación)
const barra = $('.barra');

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));
const normalizar = (t) => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// Solo http(s) o rutas relativas (evita javascript: y similares)
const urlSegura = (u) => (typeof u === 'string' && /^(https?:\/\/|[\w./%-]+$)/i.test(u.trim()) ? u.trim() : '');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const esMovil = () => matchMedia('(max-width: 820px)').matches;
const dur = (ms) => (reduceMotion ? 0 : ms);
const suave = () => (reduceMotion ? 'auto' : 'smooth');

function estado(texto, esError = false) {
  const el = $('#estado');
  el.textContent = texto;
  el.classList.toggle('error', esError);
}

const fmtMetros = new Intl.NumberFormat('es-ES', { style: 'unit', unit: 'meter', unitDisplay: 'short', maximumFractionDigits: 0 });
const fmtKm = new Intl.NumberFormat('es-ES', { style: 'unit', unit: 'kilometer', unitDisplay: 'short', maximumFractionDigits: 1 });
// Espacio duro entre n\u00FAmero y unidad para que nunca se separen
const sinCorte = (t) => t.replace(/\s/g, '\u00A0');
function formatoDistancia(m) {
  if (m < 1000) return sinCorte(fmtMetros.format(Math.round(m / 10) * 10));
  return sinCorte(fmtKm.format(m / 1000));
}

// Distancia en línea recta entre dos puntos {lat, lng}
function metros(a, b) {
  const R = 6371000, rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

// Google Maps se abre buscando el sitio por nombre + dirección (no por coordenadas).
// Si un sitio no sale bien, añade en su JSON:  "maps": "texto exacto a buscar"
function textoMaps(r) {
  if (r.maps) return r.maps;
  const partes = [r.nombre, r.direccion].filter(Boolean);
  if (!partes.join(' ').toLowerCase().includes(REGION.toLowerCase())) partes.push(REGION);
  return partes.join(', ');
}
const urlVer = (r) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(textoMaps(r));
const urlRuta = (r) => 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(textoMaps(r));

const SVG_CORAZON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.5s-8-5-8-10.7A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8 2.8c0 5.7-8 10.7-8 10.7z"/></svg>';

// Si una foto no carga, se quita y se ve el icono de la categoría
document.addEventListener('error', (e) => { if (e.target.tagName === 'IMG') e.target.remove(); }, true);

// ---------- Guardados (se quedan en este navegador) ----------
let guardados = new Set();
try { guardados = new Set(JSON.parse(localStorage.getItem(CLAVE_GUARDADOS) || '[]')); } catch (e) {}
const claveDe = (s) => s.r.categoria + '|' + s.r.nombre;
const esGuardado = (s) => guardados.has(claveDe(s));
let soloGuardados = false;

function corazonHtml(s) {
  return `<button type="button" class="corazon" data-i="${s.i}" aria-pressed="${esGuardado(s)}" aria-label="Guardar ${esc(s.r.nombre)}">${SVG_CORAZON}</button>`;
}

function actualizarGuardados() {
  document.querySelectorAll('.corazon').forEach((b) => {
    b.setAttribute('aria-pressed', String(esGuardado(sitios[Number(b.dataset.i)])));
  });
  $('#n-guardados').textContent = guardados.size ? String(guardados.size) : '';
}

function alternarGuardado(s) {
  const k = claveDe(s);
  if (guardados.has(k)) guardados.delete(k); else guardados.add(k);
  try { localStorage.setItem(CLAVE_GUARDADOS, JSON.stringify([...guardados])); } catch (e) {}
  actualizarGuardados();
  if (soloGuardados) pintar();
}

// ---------- Mapa (MapLibre, mapa vectorial de OpenFreeMap) ----------
// Es un mapa vectorial: los nombres se dibujan aparte, así que al girar el mapa
// siguen leyéndose derechos. Gratis y sin clave, con datos de OpenStreetMap.
const mapa = new maplibregl.Map({
  container: 'mapa',
  style: 'https://tiles.openfreemap.org/styles/liberty',
  center: [-4.0, 43.2],
  zoom: 8,
  minZoom: 5,
  maxZoom: 18,
  maxPitch: 0,
  pitchWithRotate: false,
  touchPitch: false,
  attributionControl: { compact: true },
  locale: {
    'NavigationControl.ResetBearing': 'Orientar al norte',
    'NavigationControl.ZoomIn': 'Acercar',
    'NavigationControl.ZoomOut': 'Alejar',
    'AttributionControl.ToggleAttribution': 'Mostrar atribución',
    'AttributionControl.MapFeedback': 'Comentarios sobre el mapa',
    'Popup.Close': 'Cerrar',
    'Marker.Title': 'Marcador',
    'Map.Title': 'Mapa',
    'LogoControl.Title': 'Logotipo de MapLibre',
    'CooperativeGesturesHandler.MobileHelpText': 'Usa dos dedos para mover el mapa',
    'CooperativeGesturesHandler.WindowsHelpText': 'Usa Ctrl + rueda del ratón para hacer zoom',
    'CooperativeGesturesHandler.MacHelpText': 'Usa ⌘ + rueda del ratón para hacer zoom'
  }
});

// En pantallas táctiles el mapa se mueve con dos dedos; con uno se desplaza la página,
// así nunca te quedas atrapado dentro del mapa. Con ratón funciona como siempre.
const tactil = matchMedia('(max-width: 820px), (pointer: coarse)');
const ajustarGestos = () => {
  if (tactil.matches) mapa.cooperativeGestures.enable();
  else mapa.cooperativeGestures.disable();
};
ajustarGestos();
tactil.addEventListener('change', ajustarGestos);

// Créditos del mapa plegados en la "i", para que no tapen el mapa en el móvil
mapa.once('load', () => $('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'));

// Botones de zoom y brújula (al pulsarla, el mapa vuelve a mirar al norte)
mapa.addControl(new maplibregl.NavigationControl({ showCompass: true, showZoom: true }), 'top-right');

// Botón "Ir a mi ubicación" (abajo a la derecha)
class ControlUbicacion {
  onAdd() {
    this.contenedor = document.createElement('div');
    this.contenedor.className = 'maplibregl-ctrl maplibregl-ctrl-group ctrl-ubic-grupo';
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'ctrl-ubicacion';
    b.title = 'Ir a mi ubicación';
    b.setAttribute('aria-label', 'Ir a mi ubicación');
    b.innerHTML = '<span class="maplibregl-ctrl-icon" aria-hidden="true"></span>';
    b.addEventListener('click', () => ubicar('centrar'));
    this.contenedor.appendChild(b);
    return this.contenedor;
  }
  onRemove() { this.contenedor.remove(); }
}
mapa.addControl(new ControlUbicacion(), 'bottom-right');

// Círculo de precisión de la ubicación
let precisionActual = null;
function dibujarPrecision() {
  const src = mapa.getSource('precision');
  if (!src) return;
  if (!precisionActual) { src.setData({ type: 'FeatureCollection', features: [] }); return; }
  const { lng, lat, r } = precisionActual;
  const pts = [];
  for (let i = 0; i <= 64; i++) {
    const a = (i / 64) * 2 * Math.PI;
    pts.push([lng + (r * Math.cos(a)) / (111320 * Math.cos((lat * Math.PI) / 180)), lat + (r * Math.sin(a)) / 110574]);
  }
  src.setData({ type: 'Feature', geometry: { type: 'Polygon', coordinates: [pts] } });
}
mapa.on('load', () => {
  mapa.addSource('precision', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  const azul = getComputedStyle(document.documentElement).getPropertyValue('--color-yo').trim();
  mapa.addLayer({ id: 'precision-relleno', type: 'fill', source: 'precision', paint: { 'fill-color': azul, 'fill-opacity': 0.1 } });
  mapa.addLayer({ id: 'precision-linea', type: 'line', source: 'precision', paint: { 'line-color': azul, 'line-width': 1 } });
  dibujarPrecision();
});

function limites(puntos) {                 // puntos: [lng, lat]
  const b = new maplibregl.LngLatBounds();
  puntos.forEach((p) => b.extend(p));
  return b;
}

// ---------- Estado ----------
let sitios = [];            // { i, r, pos, marcador, visible, dist }
let filtroCat = 'Todos';
let filtroTipo = 'Todos';
let radioKm = 0;
let origen = null;          // { lat, lng }
let activo = null;
let marcadorOrigen = null;
let lugarBuscado = null;
let buscando = false;

// El estado (filtros, distancia y lugar buscado) vive en la URL:  ?cat=Rutas&tipo=Costera&km=5&q=Santillana
function escribirUrl() {
  const p = new URLSearchParams();
  if (filtroCat !== 'Todos') p.set('cat', filtroCat);
  if (filtroTipo !== 'Todos') p.set('tipo', filtroTipo);
  if (radioKm > 0) p.set('km', String(radioKm));
  if (lugarBuscado) p.set('q', lugarBuscado);
  const s = p.toString();
  try { history.replaceState(null, '', location.pathname + (s ? '?' + s : '') + location.hash); } catch (e) {}
}

const visibles = () => sitios.filter((s) =>
  (filtroCat === 'Todos' || s.r.categoria === filtroCat) &&
  (filtroTipo === 'Todos' || tiposDe(s.r).includes(filtroTipo)) &&
  (!soloGuardados || esGuardado(s)) &&
  (radioKm === 0 || !origen || s.dist <= radioKm * 1000)
);

// ---------- Plantillas ----------
function lineaCategoria(r) {
  return `<span style="--c:${colorDe(r.categoria)};display:contents">${iconoDe(r.categoria)}</span>${esc(r.categoria)}${textoTipos(r)}`;
}

function distMeta(s) {
  return s.dist != null ? `<span class="dist-meta">${formatoDistancia(s.dist)}</span>` : '';
}

function etiquetasHtml(r) {
  const e = Array.isArray(r.etiquetas) ? r.etiquetas.filter(Boolean).slice(0, 4) : [];
  return e.length ? `<span class="etiquetas">${e.map((t) => `<span class="etiqueta">${esc(t)}</span>`).join('')}</span>` : '';
}

function miniDetalles(r) {
  if (!r.detalles || typeof r.detalles !== 'object') return '';
  const items = Object.entries(r.detalles).slice(0, 2).map(([k, v]) => `<span>${esc(k)}: ${esc(v)}</span>`).join('');
  return items ? `<span class="mini-detalles">${items}</span>` : '';
}

// Miniatura solo si el sitio tiene foto; si no, la fila es solo texto
function mediaHtml(r) {
  const f = urlSegura(r.foto);
  return f ? `<span class="media"><img src="${esc(f)}" alt="" loading="lazy" decoding="async" width="48" height="48"></span>` : '';
}

// Una fila de la tabla: nombre y distancia; categoría y dirección; la nota en una línea; las etiquetas
function tarjetaHtml(s) {
  const r = s.r;
  const esRuta = r.categoria === 'Rutas';
  return `<li class="tarjeta" id="t-${s.i}" style="--c:${colorDe(r.categoria)}">
    <button type="button" class="tarjeta-cuerpo" data-i="${s.i}">
      ${mediaHtml(r)}
      <span class="tarjeta-info">
        <span class="nombre" translate="no">${esc(r.nombre)}</span>
        <span class="linea2"><span class="meta">${lineaCategoria(r)}</span>${r.direccion ? `<span class="dir">${esc(r.direccion)}</span>` : ''}</span>
        ${r.nota ? `<span class="nota">${esc(r.nota)}</span>` : ''}
        ${miniDetalles(r)}
        ${etiquetasHtml(r)}
      </span>
      ${s.dist != null ? `<span class="dist num">${formatoDistancia(s.dist)}</span>` : ''}
    </button>
    <div class="acciones">
      <a href="${urlRuta(r)}" target="_blank" rel="noopener">${esRuta ? 'Cómo llegar al inicio' : 'Cómo llegar'}</a>
      <button type="button" class="btn-det" data-i="${s.i}">Ver detalles</button>
      ${corazonHtml(s)}
    </div>
  </li>`;
}

// Recomendaciones: otra tabla corta en la hoja
function destacadoHtml(s) {
  const r = s.r;
  const f = urlSegura(r.foto);
  return `<li class="dest" style="--c:${colorDe(r.categoria)}">
    <span class="dest-ico" aria-hidden="true">${f ? `<img src="${esc(f)}" alt="" loading="lazy" decoding="async" width="40" height="40">` : iconoDe(r.categoria)}</span>
    <span class="dest-txt">
      <h3 class="dest-nombre" translate="no">${esc(r.nombre)}</h3>
      <span class="dest-meta">${esc(r.categoria)}${textoTipos(r)}</span>
    </span>
    ${s.dist != null ? `<span class="dest-dist num">${formatoDistancia(s.dist)}</span>` : '<span class="dest-dist"></span>'}
    <span class="dest-acc">
      <button type="button" class="btn-det" data-i="${s.i}">Ver detalles</button>
      ${corazonHtml(s)}
    </span>
  </li>`;
}

function popupHtml(s) {
  const r = s.r;
  return `<div class="pop" style="--c:${colorDe(r.categoria)}">
    <strong translate="no">${esc(r.nombre)}</strong>
    <span>${lineaCategoria(r)}</span>
    ${r.direccion ? `<span>${esc(r.direccion)}</span>` : ''}
    <div class="acc">
      <a href="${urlVer(r)}" target="_blank" rel="noopener">Ver en Google Maps</a>
      <button type="button" class="btn-det" data-i="${s.i}">Detalles</button>
    </div>
  </div>`;
}

// ---------- Pintar ----------
function pintarDestacados() {
  // Primero se ordena por distancia y luego se cogen los 8 más cercanos.
  const d = sitios.filter((s) => s.r.destacado === true);
  if (origen) d.sort((a, b) => a.dist - b.dist);
  d.splice(8);
  $('#recomendados').hidden = !d.length;
  $('#nav-recomendados').hidden = !d.length;
  $('#destacados').innerHTML = d.map(destacadoHtml).join('');
}

function pintar() {
  const vis = visibles();
  if (origen) vis.sort((a, b) => a.dist - b.dist);

  sitios.forEach((s) => {
    const v = vis.includes(s);
    if (v && !s.visible) {
      s.marcador.addTo(mapa);
      // MapLibre pone "Marcador" como nombre al añadirlo; se recupera el nombre del sitio
      s.marcador.getElement().setAttribute('aria-label', `${s.r.nombre}, ${s.r.categoria}`);
      s.visible = true;
    }
    else if (!v && s.visible) { s.marcador.remove(); s.visible = false; }
  });

  $('#lista').innerHTML = vis.length
    ? vis.map(tarjetaHtml).join('')
    : `<li class="vacio">${soloGuardados && !guardados.size
        ? 'Aún no has guardado ningún sitio. Toca el corazón de un sitio para tenerlo aquí.'
        : 'No hay sitios con este filtro. Prueba con otro.'}</li>`;

  const n = `${vis.length} ${vis.length === 1 ? 'sitio' : 'sitios'}`;
  $('#resumen').textContent = soloGuardados
    ? `${vis.length} ${vis.length === 1 ? 'sitio guardado' : 'sitios guardados'} en este navegador`
    : origen
      ? `${n}, del más cercano al más lejano (distancia en línea recta)`
      : `${n}. Busca dónde estás para ordenarlos por cercanía.`;

  pintarDestacados();
  if (activo && vis.includes(activo)) marcarActivo(activo, true);
}

function marcarActivo(s, si) {
  s.marcador.getElement().classList.toggle('activo', si);
  document.getElementById('t-' + s.i)?.classList.toggle('activa', si);
}

function abrirPopup(s) {
  if (!s.marcador.getPopup().isOpen()) s.marcador.togglePopup();
}

// Lleva la vista al bloque "Cerca de ti" si está lejos de la pantalla
function verListado() {
  const r = $('#cerca').getBoundingClientRect();
  if (r.top > innerHeight * 0.6) $('#cerca').scrollIntoView({ behavior: suave(), block: 'start' });
}

// Quita la selección: se llama al cerrar la ventanita del sitio (con la X o tocando
// fuera en el mapa), al volver a tocar el sitio seleccionado o con la tecla Esc.
function quitarSeleccion() {
  if (!activo) return;
  const s = activo;
  activo = null;
  marcarActivo(s, false);
  if (s.marcador.getPopup().isOpen()) s.marcador.togglePopup();
}

// En el móvil el mapa es bajo: el sitio se pone por debajo del centro para que
// su recuadro quepa encima sin quedar tapado por el filtro de distancia y el zoom.
const desplazamiento = () => [0, esMovil() ? Math.round($('#mapa').clientHeight * 0.28) : 0];

function destacar(s, volar) {
  if (activo && activo !== s) {
    const previo = activo;
    activo = null;
    marcarActivo(previo, false);
    if (previo.marcador.getPopup().isOpen()) previo.marcador.togglePopup();
  }
  activo = s;
  marcarActivo(s, true);

  if (volar) {
    mapa.easeTo({ center: [s.r.lng, s.r.lat], zoom: Math.max(mapa.getZoom(), 14), offset: desplazamiento(), duration: dur(600) });
    abrirPopup(s);
    const m = $('.mapa-wrap').getBoundingClientRect();
    if (m.top < 0 || m.bottom > innerHeight) $('.mapa-wrap').scrollIntoView({ behavior: suave(), block: esMovil() ? 'start' : 'center' });
  } else if (!esMovil()) {
    // En escritorio la lista está al lado del mapa y se lleva el sitio a la vista.
    document.getElementById('t-' + s.i)?.scrollIntoView({ block: 'nearest', behavior: suave() });
  } else {
    // En el móvil la página no se mueve: se centra el sitio en el mapa.
    mapa.easeTo({ center: [s.r.lng, s.r.lat], offset: desplazamiento(), duration: dur(400) });
  }
}

function crearMarcador(s) {
  const r = s.r;
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'pin-wrap';
  el.setAttribute('aria-label', `${r.nombre}, ${r.categoria}`);
  el.innerHTML = `<span class="pin" style="--c:${colorDe(r.categoria)}"><i class="pin-ico" aria-hidden="true">${iconoDe(r.categoria)}</i></span>`;

  const popup = new maplibregl.Popup({ offset: [0, -38], maxWidth: '290px' }).setHTML(popupHtml(s));
  popup.on('close', () => { if (activo === s) quitarSeleccion(); });
  const m = new maplibregl.Marker({ element: el, anchor: 'bottom' })
    .setLngLat([r.lng, r.lat])
    .setPopup(popup);

  el.addEventListener('click', () => destacar(s, false));   // el popup lo abre MapLibre al hacer clic
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      destacar(s, false);
      m.togglePopup();
    }
  });
  return m;
}

// ---------- Ficha de detalle ----------
const dlg = $('#detalle');

// Texto del botón según adónde lleva el enlace del sitio
function textoWeb(url) {
  if (/instagram\.com/i.test(url)) return 'Instagram';
  if (/facebook\.com/i.test(url)) return 'Facebook';
  return 'Web';
}

// Teléfono: solo cifras (y + inicial) para el enlace tel:, que en el móvil abre
// la app de teléfono con el número ya marcado. Los de 9 cifras llevan +34.
function telefonoDe(r) {
  const t = String(r.telefono || '').replace(/[^\d+]/g, '');
  if (!/^\+?\d{9,15}$/.test(t)) return null;
  const enlace = t.startsWith('+') ? t : (t.length === 9 ? '+34' + t : t);
  const visible = t.length === 9 ? t.replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3') : String(r.telefono).trim();
  return { enlace, visible };
}

function abrirDetalle(s) {
  const r = s.r;
  const f = urlSegura(r.foto);
  const web = urlSegura(r.web);
  const tel = telefonoDe(r);
  const esRuta = r.categoria === 'Rutas';
  const det = r.detalles && typeof r.detalles === 'object' ? Object.entries(r.detalles) : [];

  // Sin foto no hay cabecera de imagen: el icono va junto al nombre
  dlg.innerHTML = `
    ${f ? `<div class="det-media"><img src="${esc(f)}" alt="" decoding="async" width="544" height="200"></div>` : ''}
    <div class="det-cuerpo" style="--c:${colorDe(r.categoria)}">
      <div class="det-cab">
        <h2 id="det-titulo" translate="no">${esc(r.nombre)}</h2>
        <button type="button" class="det-cerrar" aria-label="Cerrar">×</button>
      </div>
      <p class="meta">${lineaCategoria(r)}${s.dist != null ? distMeta(s) : ''}</p>
      ${r.direccion ? `<p class="dir">${esc(r.direccion)}</p>` : ''}
      ${tel ? `<p class="dir">Teléfono: <a href="tel:${esc(tel.enlace)}">${esc(tel.visible)}</a></p>` : ''}
      ${etiquetasHtml(r)}
      ${r.nota ? `<p>${esc(r.nota)}</p>` : ''}
      ${det.length ? `<dl class="det-lista">${det.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''}
      <div class="det-acciones">
        <a class="btn-prim" href="${urlVer(r)}" target="_blank" rel="noopener">Ver en Google Maps</a>
        <a class="btn-sec" href="${urlRuta(r)}" target="_blank" rel="noopener">${esRuta ? 'Cómo llegar al inicio' : 'Cómo llegar'}</a>
        ${tel ? `<a class="btn-sec" href="tel:${esc(tel.enlace)}">Llamar</a>` : ''}
        ${web ? `<a class="btn-sec" href="${esc(web)}" target="_blank" rel="noopener">${esRuta ? 'Ver ruta' : textoWeb(web)}</a>` : ''}
      </div>
      <div class="det-otras">
        <button type="button" class="enlace" data-mapa="${s.i}">Ver en el mapa</button>
        ${corazonHtml(s)}
      </div>
    </div>`;
  dlg.showModal();
}

dlg.addEventListener('click', (e) => {
  if (e.target === dlg || e.target.closest('.det-cerrar')) { dlg.close(); return; }
  const m = e.target.closest('[data-mapa]');
  if (m) { dlg.close(); destacar(sitios[Number(m.dataset.mapa)], true); }
});

// Acciones comunes (tarjetas, recomendaciones, popups y ficha)
document.addEventListener('click', (e) => {
  const d = e.target.closest('.btn-det');
  if (d) { abrirDetalle(sitios[Number(d.dataset.i)]); return; }
  const h = e.target.closest('.corazon');
  if (h) alternarGuardado(sitios[Number(h.dataset.i)]);
});

// ---------- Filtros: categorías, tipos y distancia ----------
function construirCategorias() {
  const presentes = CATEGORIAS.filter((c) => sitios.some((s) => s.r.categoria === c.nombre));
  const cont = $('#categorias');
  const tile = (valor, icono, color) =>
    `<button type="button" class="cat" aria-pressed="${filtroCat === valor}" data-valor="${esc(valor)}" style="--c:${color}">
       <span class="cat-ico" aria-hidden="true">${icono}</span><span>${esc(valor)}</span></button>`;
  cont.innerHTML = tile('Todos', svgIcono('todos'), 'var(--color-cat-otro)') + presentes.map((c) => tile(c.nombre, svgIcono(c.icono), c.color)).join('');
}

function construirFiltrosTipo() {
  const cont = $('#filtros-tipo');
  const tipos = filtroCat === 'Todos' ? [] : [...new Set(
    sitios.filter((s) => s.r.categoria === filtroCat).flatMap((s) => tiposDe(s.r))
  )];
  if (tipos.length < 2) { cont.hidden = true; cont.innerHTML = ''; return; }
  const chip = (valor) => `<button type="button" class="chip" aria-pressed="${filtroTipo === valor}" data-valor="${esc(valor)}">${esc(valor)}</button>`;
  cont.hidden = false;
  cont.innerHTML = chip('Todos') + tipos.map(chip).join('');
}

function construirRadio() {
  const sel = $('#radio');
  sel.innerHTML = RADIOS.map((k) =>
    `<option value="${k}">${k === 0 ? 'Sin límite de distancia' : 'Distancia menor de ' + k + ' km'}</option>`).join('');
  sel.value = String(radioKm);
  sel.disabled = !origen;
  sel.title = origen ? '' : 'Busca dónde estás para filtrar por distancia';
}

function ajustarVista() {
  if (origen) return;
  const pts = visibles().map((s) => [s.r.lng, s.r.lat]);
  if (pts.length) mapa.fitBounds(limites(pts), { padding: 50, maxZoom: 12, duration: dur(500) });
}

function encuadrarOrigen() {
  if (!origen) return;
  const vis = visibles().sort((a, b) => a.dist - b.dist).slice(0, radioKm > 0 ? 30 : 3);
  mapa.fitBounds(limites([[origen.lng, origen.lat], ...vis.map((s) => [s.r.lng, s.r.lat])]), {
    padding: esMovil() ? 40 : 70,
    maxZoom: 15,
    duration: dur(700)
  });
}

function cambiarFiltros() {
  construirCategorias();
  construirFiltrosTipo();
  pintar();
  ajustarVista();
  escribirUrl();
}

$('#categorias').addEventListener('click', (e) => {
  const b = e.target.closest('.cat');
  if (!b) return;
  filtroCat = b.dataset.valor;
  filtroTipo = 'Todos';
  soloGuardados = false;
  actualizarNavGuardados();
  cambiarFiltros();
  verListado();
});

$('#filtros-tipo').addEventListener('click', (e) => {
  const b = e.target.closest('.chip');
  if (!b) return;
  filtroTipo = b.dataset.valor;
  construirFiltrosTipo();
  pintar();
  ajustarVista();
  escribirUrl();
});

$('#radio').addEventListener('change', (e) => {
  radioKm = Number(e.target.value);
  pintar();
  encuadrarOrigen();
  escribirUrl();
});

$('#lista').addEventListener('click', (e) => {
  const b = e.target.closest('.tarjeta-cuerpo');
  if (!b) return;
  const s = sitios[Number(b.dataset.i)];
  if (activo === s) quitarSeleccion();   // tocar otra vez el sitio seleccionado lo deselecciona
  else destacar(s, true);
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !dlg.open) quitarSeleccion();
});

// "Ver todo" quita filtros y muestra el listado completo
$('#ver-todo').addEventListener('click', () => {
  filtroCat = 'Todos'; filtroTipo = 'Todos'; soloGuardados = false;
  actualizarNavGuardados();
  cambiarFiltros();
});

// ---------- Navegación (Inicio / Mapa / Guardados) ----------
// Solo un botón resaltado a la vez: el de la sección en la que estás.
// En "Cerca de ti" se resalta Guardados en vez de Mapa si estás viendo tus guardados.
const ZONAS = [
  ['nav-inicio', '#inicio'],
  ['nav-recomendados', '#recomendados'],
  ['nav-categorias', '#categorias-sec'],
  ['nav-mapa', '#cerca']
];

function marcarNav() {
  // Lecturas primero (posiciones), escrituras después (clases)
  $('#nav-recomendados').hidden = $('#recomendados').hidden;
  let activo = zonaActual();
  barra.classList.toggle('con-sombra', scrollY > 4);
  if (activo === 'nav-mapa' && soloGuardados) activo = 'nav-guardados';
  document.querySelectorAll('.nav-it').forEach((b) => {
    const si = b.id === activo;
    b.classList.toggle('activo', si);
    if (b.tagName === 'A') {
      if (si) b.setAttribute('aria-current', 'location');
      else b.removeAttribute('aria-current');
    }
  });
}

function actualizarNavGuardados() {
  $('#nav-guardados').setAttribute('aria-pressed', String(soloGuardados));
  marcarNav();
}

$('#nav-guardados').addEventListener('click', () => {
  soloGuardados = !soloGuardados;
  if (soloGuardados) { filtroCat = 'Todos'; filtroTipo = 'Todos'; }
  actualizarNavGuardados();
  cambiarFiltros();
  if (soloGuardados) $('#cerca').scrollIntoView({ behavior: suave(), block: 'start' });
});

// Los botones de sección salen de "Guardados" para que no queden dos botones resaltados
ZONAS.forEach(([id]) => $('#' + id).addEventListener('click', () => {
  if (!soloGuardados) return;
  soloGuardados = false;
  actualizarNavGuardados();
  cambiarFiltros();
}));

// La sección activa es la última cuyo inicio ya ha llegado bajo la barra fija
function zonaActual() {
  const linea = barra.getBoundingClientRect().bottom + 40;
  let actual = ZONAS[0][0];
  for (const [id, sel] of ZONAS) {
    const el = $(sel);
    if (!el.hidden && el.getBoundingClientRect().top <= linea) actual = id;
  }
  return actual;
}
// Una sola actualización por fotograma: primero se mide todo y luego se cambian las clases
let pendienteScroll = false;
function alDesplazar() {
  if (pendienteScroll) return;
  pendienteScroll = true;
  requestAnimationFrame(() => {
    pendienteScroll = false;
    marcarNav();
  });
}
addEventListener('scroll', alDesplazar, { passive: true });
addEventListener('resize', alDesplazar);
marcarNav();

// ---------- Punto de referencia (tu ubicación o un lugar buscado) ----------
function fijarOrigen(latlng, etiqueta, precision, ajustar = true) {
  origen = { lat: latlng[0], lng: latlng[1] };

  marcadorOrigen?.remove();
  const el = document.createElement('div');
  el.className = 'yo';
  el.title = etiqueta;
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', etiqueta);
  marcadorOrigen = new maplibregl.Marker({ element: el })
    .setLngLat([origen.lng, origen.lat])
    .addTo(mapa);

  precisionActual = precision && precision < 2000 ? { lng: origen.lng, lat: origen.lat, r: precision } : null;
  dibujarPrecision();

  sitios.forEach((s) => { s.dist = metros(origen, s.pos); });
  construirRadio();
  pintar();
  if (ajustar) encuadrarOrigen();
}

// ---------- Buscar un lugar (Nominatim / OpenStreetMap), con preferencia por Cantabria ----------
async function buscarLugar(q) {
  if (buscando) return;
  if (!q) { estado('Escribe un pueblo, una calle o el nombre de tu alojamiento.', true); return; }

  buscando = true;
  const btn = $('#btn-buscar');
  btn.disabled = true;
  btn.setAttribute('aria-label', 'Buscando…');
  estado('Buscando…');
  try {
    const url = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=es&countrycodes=es&viewbox=' + BBOX_REGION + '&q='
      + encodeURIComponent(q);
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const datos = await res.json();

    if (!datos.length) {
      estado('No aparece ese sitio. Prueba con el pueblo o con la calle y el pueblo.', true);
      return;
    }
    const d = datos[0];
    fijarOrigen([parseFloat(d.lat), parseFloat(d.lon)], d.display_name);
    lugarBuscado = q;
    escribirUrl();
    estado('Sitios cerca de: ' + d.display_name.split(',').slice(0, 3).join(','));
    verListado();
  } catch (err) {
    estado('No se pudo buscar ahora. Inténtalo de nuevo en un momento.', true);
  } finally {
    buscando = false;
    btn.disabled = false;
    btn.setAttribute('aria-label', 'Buscar');
  }
}

// ---------- Predicción mientras escribes (tus sitios + lugares de Photon / OpenStreetMap) ----------
const campo = $('#direccion');
const listaSug = $('#sugerencias');
let sugerencias = [];
let indiceSug = -1;
let tokenSug = 0;
let temporizadorSug = null;
let abortoSug = null;
const cachePhoton = new Map();

function sitiosCoincidentes(q) {
  const n = normalizar(q);
  return sitios
    .filter((s) => normalizar(s.r.nombre).includes(n) || normalizar(s.r.direccion).includes(n))
    .sort((a, b) => Number(normalizar(b.r.nombre).startsWith(n)) - Number(normalizar(a.r.nombre).startsWith(n)))
    .slice(0, 4)
    .map((s) => ({ tipo: 'sitio', s, titulo: s.r.nombre, sub: lineaCategoria(s.r), subHtml: true }));
}

async function pedirPhoton(q, signal) {
  const clave = normalizar(q);
  if (cachePhoton.has(clave)) return cachePhoton.get(clave);
  const url = 'https://photon.komoot.io/api/?limit=6&bbox=' + BBOX_REGION + '&lat=43.2&lon=-4.0&q=' + encodeURIComponent(q);
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const datos = await res.json();

  const vistos = new Set();
  const items = [];
  (datos.features || []).forEach((f) => {
    const p = f.properties || {};
    const titulo = p.name || [p.street, p.housenumber].filter(Boolean).join(' ');
    if (!titulo || !f.geometry) return;
    const sub = [...new Set([p.district, p.city, p.county])].filter((x) => x && x !== titulo).slice(0, 2).join(', ');
    const etiqueta = [titulo, sub].filter(Boolean).join(', ');
    if (vistos.has(etiqueta)) return;
    vistos.add(etiqueta);
    const [lng, lat] = f.geometry.coordinates;
    items.push({ tipo: 'lugar', titulo, sub, subHtml: false, etiqueta, lat, lng });
  });
  cachePhoton.set(clave, items);
  return items;
}

function cerrarSug() {
  listaSug.hidden = true;
  listaSug.innerHTML = '';
  campo.setAttribute('aria-expanded', 'false');
  campo.removeAttribute('aria-activedescendant');
  indiceSug = -1;
}

function pintarSug() {
  if (!sugerencias.length) { cerrarSug(); return; }
  let html = '';
  let ultimo = null;
  sugerencias.forEach((it, i) => {
    if (it.tipo !== ultimo) {
      html += `<li role="presentation" class="sug-grupo">${it.tipo === 'sitio' ? 'En la guía' : 'Lugares'}</li>`;
      ultimo = it.tipo;
    }
    html += `<li id="sug-${i}" role="option" class="sug" aria-selected="${i === indiceSug}" data-i="${i}">
      <b>${esc(it.titulo)}</b>${it.sub ? `<span>${it.subHtml ? it.sub : esc(it.sub)}</span>` : ''}
    </li>`;
  });
  listaSug.innerHTML = html;
  listaSug.hidden = false;
  campo.setAttribute('aria-expanded', 'true');
  if (indiceSug >= 0) campo.setAttribute('aria-activedescendant', 'sug-' + indiceSug);
  else campo.removeAttribute('aria-activedescendant');
  $('#sug-estado').textContent = `${sugerencias.length} ${sugerencias.length === 1 ? 'sugerencia' : 'sugerencias'}`;
}

function moverSug(delta) {
  if (!sugerencias.length) return;
  indiceSug = (indiceSug + delta + sugerencias.length) % sugerencias.length;
  listaSug.querySelectorAll('.sug').forEach((li) => li.setAttribute('aria-selected', String(Number(li.dataset.i) === indiceSug)));
  campo.setAttribute('aria-activedescendant', 'sug-' + indiceSug);
  document.getElementById('sug-' + indiceSug)?.scrollIntoView({ block: 'nearest' });
}

function elegirSug(i) {
  const it = sugerencias[i];
  if (!it) return;
  clearTimeout(temporizadorSug);
  abortoSug?.abort();
  tokenSug++;
  campo.value = it.titulo;
  cerrarSug();

  if (it.tipo === 'sitio') {
    // Si el filtro actual lo oculta, se quitan los filtros para poder verlo
    if (!visibles().includes(it.s)) {
      filtroCat = 'Todos'; filtroTipo = 'Todos'; soloGuardados = false; radioKm = 0;
      actualizarNavGuardados();
      construirRadio();
      cambiarFiltros();
    }
    verListado();
    destacar(it.s, true);
    estado('Mostrando: ' + it.s.r.nombre);
  } else {
    campo.value = it.etiqueta;
    fijarOrigen([it.lat, it.lng], it.etiqueta);
    lugarBuscado = it.etiqueta;
    escribirUrl();
    estado('Sitios cerca de: ' + it.etiqueta);
    verListado();
  }
}

campo.addEventListener('input', () => {
  const q = campo.value.trim();
  clearTimeout(temporizadorSug);
  abortoSug?.abort();
  tokenSug++;
  const mio = tokenSug;
  indiceSug = -1;

  if (q.length < 2) { sugerencias = []; cerrarSug(); return; }

  const locales = sitiosCoincidentes(q);
  sugerencias = locales;
  pintarSug();
  if (q.length < 3) return;

  temporizadorSug = setTimeout(async () => {
    abortoSug = new AbortController();
    try {
      const lugares = await pedirPhoton(q, abortoSug.signal);
      if (mio !== tokenSug) return;
      sugerencias = [...locales, ...lugares.slice(0, 5)];
      indiceSug = -1;
      pintarSug();
      if (!sugerencias.length) $('#sug-estado').textContent = 'Sin sugerencias';
    } catch (e) { /* sin predicción de lugares: se queda lo local; Buscar sigue funcionando */ }
  }, 300);
});

campo.addEventListener('keydown', (e) => {
  const abierta = !listaSug.hidden;
  if (e.key === 'ArrowDown') { if (abierta) { e.preventDefault(); moverSug(1); } }
  else if (e.key === 'ArrowUp') { if (abierta) { e.preventDefault(); moverSug(-1); } }
  else if (e.key === 'Enter') { if (abierta && indiceSug >= 0) { e.preventDefault(); elegirSug(indiceSug); } }
  else if (e.key === 'Escape') { if (abierta) { e.preventDefault(); cerrarSug(); } }
  else if (e.key === 'Tab') { cerrarSug(); }
});

campo.addEventListener('blur', () => setTimeout(cerrarSug, 150));
campo.addEventListener('focus', () => { if (campo.value.trim().length >= 2 && sugerencias.length) pintarSug(); });

// mousedown no quita el foco del campo; el clic elige la sugerencia
listaSug.addEventListener('mousedown', (e) => e.preventDefault());
listaSug.addEventListener('click', (e) => {
  const li = e.target.closest('.sug');
  if (li) elegirSug(Number(li.dataset.i));
});

$('#form-busqueda').addEventListener('submit', (e) => {
  e.preventDefault();
  cerrarSug();
  buscarLugar(campo.value.trim());
});

// ---------- Ubicación actual ----------
// modo 'lista': ordena por cercanía y encuadra los más próximos; modo 'centrar': vuela a tu posición
// Si no hay ubicación, se pide escribir un sitio para poder ordenar por distancia.
function pedirLugar(motivo) {
  estado(motivo + ' Escribe dónde estás (un pueblo o tu alojamiento) para ordenar los sitios por distancia.', true);
  // En móvil no se pone el foco: abriría el teclado y taparía media pantalla
  if (!tactil.matches) campo.focus({ preventScroll: true });
}

function ubicar(modo = 'lista') {
  const boton = document.querySelector('.ctrl-ubicacion');
  if (!navigator.geolocation) {
    pedirLugar('Tu navegador no permite obtener la ubicación.');
    return;
  }
  estado('Obteniendo tu ubicación…');
  boton?.setAttribute('aria-busy', 'true');
  navigator.geolocation.getCurrentPosition(
    (p) => {
      boton?.removeAttribute('aria-busy');
      const ll = [p.coords.latitude, p.coords.longitude];
      fijarOrigen(ll, 'Tu ubicación', p.coords.accuracy, modo === 'lista');
      if (modo === 'centrar') {
        mapa.easeTo({ center: [ll[1], ll[0]], zoom: Math.max(mapa.getZoom(), 14), duration: dur(700) });
      }
      lugarBuscado = null;
      escribirUrl();
      estado('Ordenado por cercanía a tu ubicación.');
    },
    (err) => {
      boton?.removeAttribute('aria-busy');
      const mensajes = {
        1: 'La web no tiene permiso para ver tu ubicación.',
        2: 'No se pudo determinar tu posición.',
        3: 'La ubicación tardó demasiado.'
      };
      pedirLugar(mensajes[err.code] || 'No se pudo obtener tu ubicación.');
    },
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
  );
}
$('#btn-ubicacion').addEventListener('click', () => ubicar('lista'));

// ---------- Carga de datos: un archivo por categoría ----------
async function cargarDatos() {
  const resultados = await Promise.allSettled(
    // no-cache: el navegador pregunta siempre si hay datos nuevos (si no, el móvil enseña los viejos)
    CATEGORIAS.map((c) => fetch(c.archivo, { cache: 'no-cache' }).then((r) => {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }))
  );

  const todos = [];
  const fallidas = [];
  const sinCoordenadas = [];

  resultados.forEach((res, k) => {
    const cat = CATEGORIAS[k];
    if (res.status !== 'fulfilled' || !Array.isArray(res.value)) { fallidas.push(cat); return; }
    res.value.forEach((r) => {
      if (!Number.isFinite(r.lat) || !Number.isFinite(r.lng)) { sinCoordenadas.push(r.nombre || '(sin nombre)'); return; }
      todos.push({ ...r, categoria: cat.nombre });   // la categoría la da el archivo
    });
  });
  return { todos, fallidas, sinCoordenadas };
}

construirRadio();

cargarDatos().then(({ todos, fallidas, sinCoordenadas }) => {
  sitios = todos.map((r, i) => {
    const s = { i, r, pos: { lat: r.lat, lng: r.lng }, visible: false, dist: null };
    s.marcador = crearMarcador(s);
    return s;
  });

  const params = new URLSearchParams(location.search);
  const catUrl = params.get('cat');
  if (catUrl && sitios.some((s) => s.r.categoria === catUrl)) {
    filtroCat = catUrl;
    const tipoUrl = params.get('tipo');
    if (tipoUrl && sitios.some((s) => s.r.categoria === catUrl && tiposDe(s.r).includes(tipoUrl))) filtroTipo = tipoUrl;
  }
  const kmUrl = Number(params.get('km'));
  if (RADIOS.includes(kmUrl)) { radioKm = kmUrl; construirRadio(); }

  construirCategorias();
  construirFiltrosTipo();
  actualizarGuardados();
  pintar();
  ajustarVista();

  if (fallidas.length === CATEGORIAS.length) {
    estado('No se pudieron cargar los datos. Abre la web desde su URL publicada o desde un servidor local, no con doble clic.', true);
    return;
  }
  if (fallidas.length) {
    estado('No se pudo cargar: ' + fallidas.map((c) => c.archivo).join(', ') + '. Comprueba que el archivo existe y que no tiene errores de formato.', true);
  } else if (sinCoordenadas.length) {
    estado('Sitios sin lat/lng válidos (no se muestran): ' + sinCoordenadas.join(', '), true);
  }

  // Si la URL trae un lugar (?q=...), se busca. Si no, se pide la ubicación del dispositivo
  // para ordenar por distancia; si la rechazan (ahora o antes), se pide escribir un sitio.
  const qUrl = params.get('q');
  if (qUrl) {
    campo.value = qUrl;
    buscarLugar(qUrl);
  } else if (navigator.permissions) {
    navigator.permissions.query({ name: 'geolocation' })
      .then((p) => {
        if (p.state === 'denied') pedirLugar('La web no tiene permiso para ver tu ubicación.');
        else ubicar('lista');
      })
      .catch(() => ubicar('lista'));
  } else {
    ubicar('lista');
  }
});
