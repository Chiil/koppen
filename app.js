// Interactive Koppen-Geiger map. Data layout: see prepare_data.py.
const RES = 0.1, NLAT = 1800, NLON = 3600, MISSING = -32768;
const CLASS_TILE = 100, CLIM_TILE = 20;  // cells per tile side (10 and 2 deg)
const SOURCES = [
  { name: 'Observations', name_nl: 'Waarnemingen', short: 'Observations', short_nl: 'Waarnemingen', bar: '#c8c8c8', line: '#333333', dash: [] },
  { name: 'ICON model', name_nl: 'ICON-model', short: 'ICON', bar: '#4e8fd0', line: '#1f5fa8', dash: [6, 3] },
  { name: 'IFS-FESOM model', name_nl: 'IFS-FESOM-model', short: 'IFS-FESOM', bar: '#e06666', line: '#b22222', dash: [2, 3] },
];
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const MONTHS = [...Array(12).keys()];

let source = 0;
let chart = null;
let marker = null;
let current = null;  // place shown below the map: { lat, lon }
let worldLink = null;
let mapNeedsView = false;  // the page opened with the map box folded

const map = L.map('map', {
  crs: L.CRS.EPSG4326,
  minZoom: 0.5, maxZoom: 8, zoomSnap: 0.25,
  maxBounds: [[-90, -200], [90, 200]], maxBoundsViscosity: 1,
  worldCopyJump: false, fadeAnimation: false,
});
const WORLD = [[-58, -180], [84, 180]];
map.fitBounds(WORLD);

// Button below the zoom buttons that zooms out to the whole world.
const WorldButton = L.Control.extend({
  options: { position: 'topleft' },
  onAdd() {
    const box = L.DomUtil.create('div', 'leaflet-bar');
    const a = L.DomUtil.create('a', 'world-button', box);
    a.href = '#';
    a.setAttribute('role', 'button');
    worldLink = a;  // title set by applyTexts
    a.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8">'
      + '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18M5 7h14M5 17h14"/></svg>';
    L.DomEvent.disableClickPropagation(box);
    L.DomEvent.on(a, 'click', e => { L.DomEvent.preventDefault(e); map.flyToBounds(WORLD, { duration: 0.8 }); });
    return box;
  },
});
new WorldButton().addTo(map);

// Grid cell (row from the north, column from the date line) of a point.
function cellOf(lat, lon) {
  lon = ((lon + 180) % 360 + 360) % 360 - 180;
  const i = Math.min(NLAT - 1, Math.max(0, Math.floor((90 - lat) / RES)));
  const j = Math.min(NLON - 1, Math.max(0, Math.floor((lon + 180) / RES)));
  return [i, j];
}

function textColor(hex) {
  const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b < 140 ? '#fff' : '#000';
}

function formatCoords(lat, lon) {
  const [n, s, e, w] = t('dirs');
  const num = v => Math.abs(v).toFixed(1).replace('.', t('decimal'));
  return `${num(lat)}°${lat >= 0 ? n : s}, ${num(lon)}°${lon >= 0 ? e : w}`;
}

// Data tiles, each fetched once. A missing tile (all sea) gives null.
const cache = {};
function loadTile(folder, i, j, n, Type) {
  const key = `${folder}/${Math.floor(i / n)}_${Math.floor(j / n)}`;
  if (!(key in cache)) {
    cache[key] = fetch(`data/${key}.bin`)
      .then(r => (r.ok ? r.arrayBuffer().then(b => new Type(b)) : null))
      .catch(() => null);
  }
  return cache[key];
}

// Classes of the three sources in cell (i, j); null for sea.
async function classesAt(i, j) {
  const t = await loadTile('classes', i, j, CLASS_TILE, Uint8Array);
  return SOURCES.map((_, s) => {
    const k = t ? t[(s * CLASS_TILE + i % CLASS_TILE) * CLASS_TILE + j % CLASS_TILE] : 0;
    return k > 0 ? KOPPEN[k - 1] : null;
  });
}

// Temperature (degC) and precipitation (mm) of the three sources in cell (i, j).
async function climateAt(i, j) {
  const t = await loadTile('clim', i, j, CLIM_TILE, Int16Array);
  if (!t) return null;
  const base = ((i % CLIM_TILE) * CLIM_TILE + (j % CLIM_TILE)) * 3 * 2 * 12;
  return SOURCES.map((_, s) => {
    const get = (v, m) => { const x = t[base + (s * 2 + v) * 12 + m]; return x === MISSING ? null : x; };
    return {
      T: MONTHS.map((_, m) => { const x = get(0, m); return x === null ? null : x / 10; }),
      P: MONTHS.map((_, m) => get(1, m)),
    };
  });
}

// Show the zones and climate of a point below the map.
async function showLocation(lat, lon, scroll = true) {
  const mine = current = { lat, lon };
  if (scroll) setCollapsed(document.getElementById('detail'), false);  // a new place opens a folded chart box
  const [i, j] = cellOf(lat, lon);
  const detail = document.getElementById('detail');
  const chartParts = document.querySelectorAll('.chart-box, .chart-legend, #detail .note');
  if (marker) marker.setLatLng([lat, lon]); else marker = L.marker([lat, lon]).addTo(map);

  const [zones, clim] = await Promise.all([classesAt(i, j), climateAt(i, j)]);
  if (current !== mine) return;  // another place was chosen, or the map was reset, while the data loaded
  detail.hidden = false;  // before drawing, so that the chart gets its size
  if (!zones[0] || !clim) {
    document.getElementById('detail-title').textContent = `${formatCoords(lat, lon)}: ${t('seaClick')}`;
    document.getElementById('chips').innerHTML = '';
    chartParts.forEach(e => { e.hidden = true; });
    setTreeData(null, null);
    return;
  }
  chartParts.forEach(e => { e.hidden = false; });
  document.getElementById('detail-title').textContent = [nearText(lat, lon), `(${formatCoords(lat, lon)})`].filter(Boolean).join(' ');

  document.getElementById('chips').innerHTML = zones.map((z, s) => {
    const wrong = s > 0 && z.code !== zones[0].code;
    return `<div class="chip${wrong ? ' wrong' : ''}" style="background:${z.color};color:${textColor(z.color)}">
      <div class="who">${tr(SOURCES[s], 'name')}${s > 0 ? `: ${t(wrong ? 'different' : 'same')}` : ''}</div>
      <div class="code">${z.code}</div>
      <div class="name">${tr(z, 'name')}</div>
      <div class="desc">${tr(z, 'text')}</div></div>`;
  }).join('');

  drawChart(clim);
  setTreeData(zones, clim);
  if (scroll) detail.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function drawChart(clim) {
  const datasets = [];
  clim.forEach((c, s) => datasets.push({
    type: 'line', label: `${tr(SOURCES[s], 'name')}: ${t('temperature').toLowerCase()}`, data: c.T, yAxisID: 'T',
    borderColor: SOURCES[s].line, backgroundColor: SOURCES[s].line, borderDash: SOURCES[s].dash,
    borderWidth: 2.5, pointRadius: 3, tension: 0.3, order: 0,
  }));
  clim.forEach((c, s) => datasets.push({
    type: 'bar', label: `${tr(SOURCES[s], 'name')}: ${t('precipitation').toLowerCase()}`, data: c.P, yAxisID: 'P',
    backgroundColor: SOURCES[s].bar, borderColor: '#333', borderWidth: 0.5, order: 1,
  }));

  // Same axes as the paper where possible, extended for very cold or very wet places.
  const Tmin = Math.min(...clim.flatMap(c => c.T.filter(x => x !== null)));
  const Pmax = Math.max(...clim.flatMap(c => c.P.filter(x => x !== null)));
  const tLow = Math.min(-20, 10 * Math.floor(Tmin / 10));
  const pHigh = Math.max(400, 100 * Math.ceil(Pmax / 100));

  // Same font as the page: 0.9 rem for ticks and tooltips (like the legend below the chart), 1 rem for the axis titles.
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
  Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
  Chart.defaults.font.size = 0.9 * rem;
  Chart.defaults.color = '#1d2330';
  const axisTitle = text => ({ display: true, text, font: { size: rem, weight: '600' } });

  const options = {
    responsive: true, maintainAspectRatio: false, animation: { duration: 300 }, locale: t('locale'),
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false },  // HTML legend below the chart, see buildChartLegend
      tooltip: {
        callbacks: {
          label: ctx => `${ctx.dataset.label}: ${ctx.formattedValue}${ctx.dataset.yAxisID === 'T' ? ' °C' : ' mm'}`,
        },
      },
    },
    scales: {
      T: { position: 'left', min: tLow, max: tLow + 70, title: axisTitle(t('axisT')) },
      P: { position: 'right', min: 0, max: pHigh, grid: { drawOnChartArea: false },
           title: axisTitle(t('axisP')) },
    },
  };

  if (chart) chart.destroy();
  document.querySelectorAll('#chart-legend button').forEach(b => b.classList.remove('off'));
  chart = new Chart(document.getElementById('chart'), { data: { labels: t('months'), datasets }, options });
}

// Legend of the chart as a fixed grid: one row for temperature (lines), one for precipitation (bars),
// one column per source. Clicking an entry hides or shows that line or bar.
function buildChartLegend() {
  const box = document.getElementById('chart-legend');
  box.innerHTML = '';
  const rows = [['T', t('temperature')], ['P', t('precipitation')]];
  rows.forEach(([v, label], row) => {
    box.insertAdjacentHTML('beforeend', `<div class="cl-label">${label}</div>`);
    SOURCES.forEach((src, s) => {
      const sample = v === 'T'
        ? `<svg width="36" height="12"><line x1="2" y1="6" x2="34" y2="6" stroke="${src.line}" stroke-width="3"
             stroke-dasharray="${src.dash.join(' ')}"/></svg>`
        : `<span class="cl-bar" style="background:${src.bar}"></span>`;
      const b = document.createElement('button');
      b.innerHTML = `${sample}<span class="full">${tr(src, 'name')}</span><span class="short">${tr(src, 'short')}</span>`;
      b.onclick = () => {
        if (!chart) return;
        const n = row * SOURCES.length + s;  // dataset order in drawChart: 3 lines, then 3 bars
        chart.setDatasetVisibility(n, !chart.isDatasetVisible(n));
        b.classList.toggle('off', !chart.isDatasetVisible(n));
        chart.update();
      };
      box.appendChild(b);
    });
  });
}

function buildLegend() {
  const legend = document.getElementById('legend');
  const text = document.getElementById('legend-text');
  legend.innerHTML = '';
  text.innerHTML = '';
  // Columns: A with B below it, then C, D and E. The A/B column and C share a block, so that B ends level with C.
  const columns = { A: 0, B: 0, C: 1, D: 2, E: 3 };
  const div = cls => Object.assign(document.createElement('div'), { className: cls });
  const pair = legend.appendChild(div('legend-pair'));
  const cols = [0, 1, 2, 3].map(c => (c < 2 ? pair : legend).appendChild(div('legend-col')));
  GROUPS.forEach(g => {
    const div = document.createElement('div');
    div.className = 'legend-group';
    div.innerHTML = `<h3>${g.letter}: ${tr(g, 'name')}</h3>`;
    KOPPEN.filter(k => k.code[0] === g.letter).forEach(k => {
      const b = document.createElement('button');
      b.innerHTML = `<span class="swatch" style="background:${k.color}"></span><b>${k.code}</b> ${tr(k, 'name')}`;
      b.onclick = () => {
        legend.querySelectorAll('button').forEach(x => x.classList.remove('selected'));
        b.classList.add('selected');
        text.innerHTML = `<b>${k.code}, ${tr(k, 'name')}.</b> ${tr(k, 'text')} `
          + `<i>${t('group')} ${g.letter} (${tr(g, 'name')}): ${tr(g, 'text')}</i>`;
      };
      div.appendChild(b);
    });
    cols[columns[g.letter]].appendChild(div);
  });
}

// Latitude and longitude lines, closer together when zoomed in, with labels at the left and bottom edge of the map.
function addGraticule() {
  const lines = L.layerGroup().addTo(map);
  const fmt = (v, pos, neg) => (v === 0 ? '0°' : `${Math.abs(v)}°${v > 0 ? pos : neg}`);
  const label = (latlng, text, anchor) => L.marker(latlng, {
    interactive: false, keyboard: false,
    icon: L.divIcon({ className: 'grat-label', html: text, iconSize: null, iconAnchor: anchor }),
  });

  function draw() {
    lines.clearLayers();
    const [n, s, e, w] = t('dirs');
    const z = map.getZoom();
    const step = z < 2 ? 30 : z < 3 ? 15 : z < 4 ? 10 : z < 5 ? 5 : z < 6 ? 2 : 1;
    const b = map.getBounds();
    const south = Math.max(-90, b.getSouth()), north = Math.min(90, b.getNorth());
    const west = Math.max(-180, b.getWest()), east = Math.min(180, b.getEast());
    const style = v => ({ color: '#456', weight: v === 0 ? 1 : 0.6, opacity: 0.5, dashArray: v === 0 ? null : '4 4', interactive: false });

    for (let lat = Math.ceil(south / step) * step; lat <= north; lat += step) {
      if (Math.abs(lat) === 90) continue;
      L.polyline([[lat, -180], [lat, 180]], style(lat)).addTo(lines);
      label([lat, west], fmt(lat, n, s), [-4, 16]).addTo(lines);
    }
    for (let lon = Math.ceil(west / step) * step; lon <= east; lon += step) {
      L.polyline([[-90, lon], [90, lon]], style(lon)).addTo(lines);
      if (Math.abs(lon) !== 180) label([south, lon], fmt(lon, e, w), [-3, 18]).addTo(lines);
    }
  }
  map.on('moveend zoomend', draw);
  draw();
}

// Countries for the mouse readout: name, bounding box and polygons (lists of [lon, lat] rings) of each country.
let countries = [];
function prepareCountries(geo) {
  countries = geo.features.map(f => {
    const g = f.geometry;
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    const bbox = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [lon, lat] of polys.flat(2)) {
      bbox[0] = Math.min(bbox[0], lon); bbox[1] = Math.min(bbox[1], lat);
      bbox[2] = Math.max(bbox[2], lon); bbox[3] = Math.max(bbox[3], lat);
    }
    return { name: f.properties.name, name_nl: f.properties.name_nl, polys, bbox };
  });
}

function inRing(lon, lat, ring) {
  let inside = false;
  for (let a = 0, b = ring.length - 1; a < ring.length; b = a++) {
    const [x1, y1] = ring[a], [x2, y2] = ring[b];
    if ((y1 > lat) !== (y2 > lat) && lon < (x2 - x1) * (lat - y1) / (y2 - y1) + x1) inside = !inside;
  }
  return inside;
}

// Name of the country at a point, or null (sea, or a gap of the 1:50m borders).
function countryAt(lat, lon) {
  for (const c of countries) {
    const [w, s, e, n] = c.bbox;
    if (lon < w || lon > e || lat < s || lat > n) continue;
    // A point is in a polygon if it is in its outer ring and in none of its holes.
    if (c.polys.some(p => inRing(lon, lat, p[0]) && !p.slice(1).some(h => inRing(lon, lat, h)))) return tr(c, 'name');
  }
  return null;
}

// Town labels (GeoNames, more than 15 000 inhabitants). prepare_data.py gives each town the zoom level from which it is
// shown, such that labels never overlap and zooming in only adds towns.
let towns = [];
let showTowns = true;
const townLayer = L.layerGroup();
const escapeHtml = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Nearest town to a point, with its country: "Berlin, Germany", or "35 km from Berlin, Germany" if it is
// 10 km or more away. Empty if the towns are not loaded.
function nearText(lat, lon) {
  const rad = Math.PI / 180;
  let best = null, bestD = Infinity;
  for (const town of towns) {
    // Haversine distance on a sphere of radius 6371 km.
    const a = Math.sin((town[1] - lat) * rad / 2) ** 2
      + Math.cos(lat * rad) * Math.cos(town[1] * rad) * Math.sin((town[2] - lon) * rad / 2) ** 2;
    const d = 2 * 6371 * Math.asin(Math.sqrt(a));
    if (d < bestD) { bestD = d; best = town; }
  }
  if (!best) return '';
  const country = countryAt(best[1], best[2]);
  const label = country ? `${best[0]}, ${country}` : best[0];
  return bestD < 10 ? label : t('kmFrom')(Math.round(bestD), label);
}

function drawTowns() {
  townLayer.clearLayers();
  if (!showTowns) return;
  const z = Math.floor(map.getZoom() + 1e-6);
  const bounds = map.getBounds();
  for (const [name, lat, lon, capital, minZoom, left] of towns) {  // sorted by minZoom
    if (minZoom > z) break;
    if (!bounds.contains([lat, lon])) continue;
    L.marker([lat, lon], {
      interactive: false, keyboard: false,
      icon: L.divIcon({
        className: 'town', iconSize: [0, 0], iconAnchor: [0, 0],
        html: `<div class="label${capital ? ' capital' : ''}${left ? ' left' : ''}"><span class="dot"></span>${escapeHtml(name)}</div>`,
      }),
    }).addTo(townLayer);
  }
}

// Boxes with a title that fold closed to that title, with the button or by clicking the title. Remembered per box.
function setCollapsed(section, folded, remember = true) {
  section.classList.toggle('collapsed', folded);
  const btn = section.querySelector('.collapse-btn');
  btn.setAttribute('aria-expanded', String(!folded));
  btn.title = t(folded ? 'unfold' : 'fold');
  btn.setAttribute('aria-label', btn.title);
  if (remember) try { localStorage.setItem(`folded-${section.id}`, folded ? '1' : ''); } catch (e) { /* not remembered */ }
  if (section.id === 'map-box' && !folded) {
    // Leaflet must measure the map again once it is visible. A map that started folded has no proper view yet.
    map.invalidateSize();
    if (mapNeedsView) { mapNeedsView = false; if (!location.hash) map.fitBounds(WORLD); }
  }
}

function makeCollapsible() {
  document.querySelectorAll('section.collapsible').forEach(section => {
    const btn = document.createElement('button');
    btn.className = 'collapse-btn';
    btn.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.5" '
      + 'stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
    section.prepend(btn);
    const toggle = () => setCollapsed(section, !section.classList.contains('collapsed'));
    btn.onclick = toggle;
    section.querySelectorAll('h2').forEach(h => { h.onclick = toggle; });
    let folded = false;
    try { folded = localStorage.getItem(`folded-${section.id}`) === '1'; } catch (e) { /* open */ }
    if (section.id === 'map-box' && folded) mapNeedsView = true;
    setCollapsed(section, folded, false);
  });
}

// Town names come from GeoNames and are not translated; only the attribution is.
let townsAttribution = null;
function setTownsAttribution() {
  if (townsAttribution) map.attributionControl.removeAttribution(townsAttribution);
  townsAttribution = `${t('towns')}: <a href="https://www.geonames.org">GeoNames</a>`;
  map.attributionControl.addAttribution(townsAttribution);
}

// Put all texts in the current language, including those of the legends, the place shown and the map labels.
function applyTexts() {
  applyPageText();
  document.querySelectorAll('.toolbar .switch button').forEach(b => { b.textContent = tr(SOURCES[+b.dataset.source], 'name'); });
  worldLink.title = t('world');
  worldLink.setAttribute('aria-label', t('world'));
  document.querySelectorAll('section.collapsible').forEach(s => setCollapsed(s, s.classList.contains('collapsed'), false));
  buildLegend();
  buildChartLegend();
  drawTree();
  if (current) showLocation(current.lat, current.lon, false);
  if (townsAttribution) setTownsAttribution();
  map.fire('moveend');  // redraws the graticule labels
}

async function init() {
  makeCollapsible();
  applyTexts();
  document.querySelectorAll('.lang-switch button').forEach(b => {
    b.onclick = () => {
      lang = b.dataset.lang;
      try { localStorage.setItem('lang', lang); } catch (e) { /* not remembered */ }
      applyTexts();
    };
  });

  // Map tiles up to zoom 6 (a 0.1 deg cell is about 9 x 9 pixels), so that the browser hardly has to enlarge them.
  // One layer per source, swapped when switching. Changing the URL of one layer instead (setUrl) makes Leaflet
  // request tiles for a fractional zoom level when the map is at one, which do not exist: the map then turned blue.
  const layers = SOURCES.map((_, s) => L.tileLayer(`data/tiles/${s}/{z}/{x}/{y}.png`, {
    maxNativeZoom: 6, minNativeZoom: 0, noWrap: true, bounds: [[-90, -180], [90, 180]], className: 'koppen-layer',
    errorTileUrl: BLANK,  // tiles without land do not exist
  }));
  layers[0].addTo(map);

  // Opened as a file, the browser blocks fetch and the map would stay empty without a word.
  const ok = await fetch('data/borders.json', { method: 'HEAD' }).then(r => r.ok).catch(() => false);
  if (!ok) {
    const msg = location.protocol === 'file:'
      ? t('noDataFile') : t('noDataServer');
    L.popup({ closeButton: false, closeOnClick: false, maxWidth: 420 })
      .setLatLng(map.getCenter()).setContent(`<b>${t('noData')}</b><br>${msg}`).openOn(map);
    return;
  }

  const borders = await fetch('data/borders.json').then(r => r.json()).catch(() => null);
  if (borders) {
    // Drawn on a canvas, which is faster than SVG for this many points.
    L.geoJSON(borders, { style: { color: '#222', weight: 0.6, fill: false }, interactive: false, renderer: L.canvas() }).addTo(map);
    prepareCountries(borders);
  }
  addGraticule();

  towns = await fetch('data/towns.json').then(r => r.json()).catch(() => []);
  townLayer.addTo(map);
  setTownsAttribution();
  map.on('moveend zoomend', drawTowns);
  drawTowns();
  const townBox = document.getElementById('show-towns');
  townBox.onchange = () => { showTowns = townBox.checked; drawTowns(); };

  // Reset: no place selected, and the whole world in view.
  document.getElementById('reset').onclick = () => {
    current = null;
    if (marker) { marker.remove(); marker = null; }
    document.getElementById('detail').hidden = true;
    setTreeData(null, null);
    history.replaceState(null, '', location.pathname + location.search);
    map.flyToBounds(WORLD, { duration: 0.8 });
  };

  document.querySelectorAll('.toolbar .switch button').forEach(b => {
    b.onclick = () => {
      if (+b.dataset.source === source) return;
      layers[source].remove();
      source = +b.dataset.source;
      layers[source].addTo(map);
      document.querySelectorAll('.toolbar .switch button').forEach(x => x.classList.toggle('active', x === b));
      setTreeSource(source);  // the tree follows the map
    };
  });

  const hover = document.getElementById('hover');
  let hoverCell = null;
  map.on('mousemove', async e => {
    const [i, j] = cellOf(e.latlng.lat, e.latlng.lng);
    hoverCell = `${i},${j}`;
    const z = (await classesAt(i, j))[source];
    if (hoverCell !== `${i},${j}`) return;  // the mouse has moved on while the tile loaded
    const lon = ((e.latlng.lng + 180) % 360 + 360) % 360 - 180;
    const country = countryAt(e.latlng.lat, lon);
    const where = `<span class="coords">${formatCoords(e.latlng.lat, lon)}</span>`
      + (country ? `<span class="country">${country}</span>` : '');
    hover.innerHTML = where + (z
      ? `<span class="swatch" style="background:${z.color}"></span><b>${z.code}</b><span class="zone-name">${tr(z, 'name')}</span>`
      : t('sea'));
  });
  map.on('mouseout', () => { hoverCell = null; hover.textContent = t('page.hover'); });
  map.on('click', e => {
    const lat = e.latlng.lat, lon = ((e.latlng.lng + 180) % 360 + 360) % 360 - 180;
    history.replaceState(null, '', `#${lat.toFixed(2)},${lon.toFixed(2)}`);
    showLocation(lat, lon);
  });

  // A link like index.html#52.5,13.4 opens that place.
  const m = location.hash.match(/^#(-?[\d.]+),(-?[\d.]+)$/);
  if (m) { map.setView([+m[1], +m[2]], 4); showLocation(+m[1], +m[2]); }
}

init();
