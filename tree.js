// The Koppen-Geiger decision tree (revision/koppen_np.py; figure koppen_decision_tree of the paper), drawn as SVG
// with the path taken by the selected place, and a table with the numbers the questions use.
const SUMMER_MONTHS = [3, 4, 5, 6, 7, 8];  // Apr-Sep (0-based)
const WINTER_MONTHS = [0, 1, 2, 9, 10, 11];

// The quantities of the decision tree from 12 monthly temperatures (degC) and precipitation sums (mm), as koppen_np.py.
function koppenInputs(T, P) {
  const sum = a => a.reduce((x, y) => x + y, 0);
  const mean = a => sum(a) / a.length;
  const pick = (a, idx) => idx.map(i => a[i]);
  const MAT = mean(T), MAP = sum(P);
  // Summer is the warmer half-year: Apr-Sep in the north, Oct-Mar in the south.
  const boreal = mean(pick(T, SUMMER_MONTHS)) > mean(pick(T, WINTER_MONTHS));
  const [Ps, Pw] = boreal ? [pick(P, SUMMER_MONTHS), pick(P, WINTER_MONTHS)] : [pick(P, WINTER_MONTHS), pick(P, SUMMER_MONTHS)];
  const delta = sum(Pw) > 0.7 * MAP ? 0 : sum(Ps) > 0.7 * MAP ? 28 : 14;
  return {
    MAT, MAP, Pth: Math.max(0, 2 * MAT + delta),
    Tcold: Math.min(...T), Thot: Math.max(...T), Tmon10: T.filter(x => x > 10).length,
    Pdry: Math.min(...P), Psdry: Math.min(...Ps), Pwdry: Math.min(...Pw), Pswet: Math.max(...Ps), Pwwet: Math.max(...Pw),
  };
}

// Number formats in the current language.
const fmt0 = x => Math.round(x).toLocaleString(t('locale'));
const fmt1 = x => x.toLocaleString(t('locale'), { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// The questions: label lines (_{..} is a subscript), the test, and the test with the numbers of the place (one or more lines).
const TESTS = {
  B10: { label: () => ['MAP < 10 P_{th}'], ok: v => v.MAP < 10 * v.Pth, show: v => `${fmt0(v.MAP)} < ${fmt0(10 * v.Pth)}` },
  B5: { label: () => ['MAP < 5 P_{th}'], ok: v => v.MAP < 5 * v.Pth, show: v => `${fmt0(v.MAP)} < ${fmt0(5 * v.Pth)}` },
  MAT18: { label: () => ['MAT ≥ 18 °C'], ok: v => v.MAT >= 18, show: v => `${fmt1(v.MAT)} ≥ 18` },
  A: { label: () => ['T_{cold} ≥ 18 °C'], ok: v => v.Tcold >= 18, show: v => `${fmt1(v.Tcold)} ≥ 18` },
  Pdry60: { label: () => ['P_{dry} ≥ 60 mm'], ok: v => v.Pdry >= 60, show: v => `${fmt0(v.Pdry)} ≥ 60` },
  Am: { label: () => ['P_{dry} ≥ 100 − MAP/25'], ok: v => v.Pdry >= 100 - v.MAP / 25, show: v => `${fmt0(v.Pdry)} ≥ ${fmt0(100 - v.MAP / 25)}` },
  E: { label: () => ['T_{hot} ≤ 10 °C'], ok: v => v.Thot <= 10, show: v => `${fmt1(v.Thot)} ≤ 10` },
  ET: { label: () => ['T_{hot} > 0 °C'], ok: v => v.Thot > 0, show: v => `${fmt1(v.Thot)} > 0` },
  C: { label: () => ['0 < T_{cold} < 18 °C'], ok: v => v.Tcold > 0 && v.Tcold < 18, show: v => `0 < ${fmt1(v.Tcold)} < 18` },
  s: { label: () => [t('drySummer'), 'P_{sdry} < 40 &', 'P_{sdry} < P_{wwet}/3'],
       ok: v => v.Psdry < 40 && v.Psdry < v.Pwwet / 3, show: v => [`${fmt0(v.Psdry)} < 40 &`, `${fmt0(v.Psdry)} < ${fmt0(v.Pwwet / 3)}`] },
  w: { label: () => [t('dryWinter'), 'P_{wdry} < P_{swet}/10'], ok: v => v.Pwdry < v.Pswet / 10,
       show: v => `${fmt0(v.Pwdry)} < ${fmt1(v.Pswet / 10)}` },
  a: { label: () => ['T_{hot} ≥ 22 °C'], ok: v => v.Thot >= 22, show: v => `${fmt1(v.Thot)} ≥ 22` },
  b: { label: () => ['T_{mon10} ≥ 4'], ok: v => v.Tmon10 >= 4, show: v => `${v.Tmon10} ≥ 4` },
  d: { label: () => ['T_{cold} < −38 °C'], ok: v => v.Tcold < -38, show: v => `${fmt1(v.Tcold)} < −38` },
};

// Widest numbers that occur, used to size the boxes so that the tree keeps the same layout for every place.
const WIDEST = { MAT: -88.8, MAP: 88888, Pth: 88.8, Tcold: -88.8, Thot: -88.8, Tmon10: 12,
  Pdry: 888, Psdry: 888, Pwdry: 888, Pswet: 888, Pwwet: 888 };

// The tree, in the order of the paper's figure: every question has a yes and a no branch, the ends are class codes.
function buildTreeSpec() {
  const N = (test, yes, no) => ({ test, yes, no });
  const temperature = (p, cold) => N('a', `${p}a`, N('b', `${p}b`, cold ? N('d', `${p}d`, `${p}c`) : `${p}c`));
  const precipitation = g => N('s', temperature(`${g}s`, g === 'D'),
    N('w', temperature(`${g}w`, g === 'D'), temperature(`${g}f`, g === 'D')));
  return N('B10', N('B5', N('MAT18', 'BWh', 'BWk'), N('MAT18', 'BSh', 'BSk')),
    N('A', N('Pdry60', 'Af', N('Am', 'Am', 'Aw')),
      N('E', N('ET', 'ET', 'EF'), N('C', precipitation('C'), precipitation('D')))));
}

// The symbols of the table, in the order of the paper's figure.
const SYMBOLS = [
  ['MAP', v => `${fmt0(v.MAP)} mm`], ['MAT', v => `${fmt1(v.MAT)} °C`], ['P_{th}', v => `${fmt1(v.Pth)} mm`],
  ['T_{cold}', v => `${fmt1(v.Tcold)} °C`], ['T_{hot}', v => `${fmt1(v.Thot)} °C`], ['T_{mon10}', v => `${v.Tmon10}`],
  ['P_{dry}', v => `${fmt0(v.Pdry)} mm`], ['P_{sdry}', v => `${fmt0(v.Psdry)} mm`], ['P_{wdry}', v => `${fmt0(v.Pwdry)} mm`],
  ['P_{swet}', v => `${fmt0(v.Pswet)} mm`], ['P_{wwet}', v => `${fmt0(v.Pwwet)} mm`],
];

const tree = { zones: null, clim: null, source: 0 };

// Called by showLocation: zones and climate of the three sources, or null for sea.
function setTreeData(zones, clim) {
  tree.zones = zones;
  tree.clim = clim;
  drawTree();
}

function setTreeSource(s) {
  tree.source = s;
  drawTree();
}

// Text with _{..} subscripts as HTML (sub) or as SVG tspans.
const escapeText = s => s.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const htmlSub = s => escapeText(s).replace(/_\{([^}]*)\}/g, '<sub>$1</sub>');
const svgSub = s => escapeText(s).replace(/_\{([^}]*)\}/g, '<tspan dy="3" font-size="75%">$1</tspan><tspan dy="-3">​</tspan>');

let measureCtx = null;
function textWidth(s, size, weight = 400) {
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
  const family = getComputedStyle(document.body).fontFamily;
  let w = 0;
  s.split(/(_\{[^}]*\})/).forEach(part => {
    const sub = part.startsWith('_{');
    measureCtx.font = `${weight} ${sub ? size * 0.75 : size}px ${family}`;
    w += measureCtx.measureText(sub ? part.slice(2, -1) : part).width;
  });
  return w;
}

function drawTree() {
  const svg = document.getElementById('tree-svg');
  if (!svg) return;
  const FS = 12, LINE = 15, PADX = 6, PADY = 4, GAP = 30, ROW = 26, LEAF_H = 20;

  // Source buttons.
  const switchBox = document.getElementById('tree-source');
  switchBox.innerHTML = '';
  SOURCES.forEach((src, s) => {
    const b = document.createElement('button');
    b.textContent = tr(src, 'name');
    b.classList.toggle('active', s === tree.source);
    b.onclick = () => setTreeSource(s);
    switchBox.appendChild(b);
  });

  const values = tree.clim ? tree.clim.map(c => (c.T.includes(null) || c.P.includes(null) ? null : koppenInputs(c.T, c.P))) : null;
  const v = values ? values[tree.source] : null;

  // Walk the tree: nodes on the path get the branch they take.
  const root = buildTreeSpec();
  let result = null;
  (function walk(node) {
    if (typeof node === 'string') { result = node; return; }
    node.on = true;
    node.yesTaken = TESTS[node.test].ok(v);
    walk(node.yesTaken ? node.yes : node.no);
  }(v ? root : 'none'));
  if (!v) result = null;

  // Sizes, then rows for the ends and the middle of its branches for each question, then columns from left to right.
  let row = 0, width = 0;
  function layout(node, x) {
    if (typeof node === 'string') {
      const leaf = { code: node, x, w: textWidth(node, FS, 700) + 2 * PADX, h: LEAF_H, y: row++ * ROW + ROW / 2 + 6 };
      width = Math.max(width, leaf.x + leaf.w);
      return leaf;
    }
    node.lines = TESTS[node.test].label();
    node.values = [];
    if (node.on) {
      node.values = [TESTS[node.test].show(v)].flat();
      node.values[node.values.length - 1] += node.yesTaken ? ' ✓' : ' ✗';
    }
    // Every box gets room for the widest numbers, also when it is not on the path: the tree does not move.
    const wide = [TESTS[node.test].show(WIDEST)].flat();
    wide[wide.length - 1] += ' ✓';
    node.w = Math.max(...node.lines.map(s => textWidth(s, FS)), ...[...wide, ...node.values].map(s => textWidth(s, FS, 700))) + 2 * PADX;
    node.h = (node.lines.length + node.values.length) * LINE + 2 * PADY;  // the rows fix the positions, not the heights
    node.x = x;
    node.yes = layout(node.yes, x + node.w + GAP);
    node.no = layout(node.no, x + node.w + GAP);
    node.y = (node.yes.y + node.no.y) / 2;
    return node;
  }
  layout(root, 2);
  const height = row * ROW + 12;

  const parts = [];
  const dim = v ? 0.3 : 1;
  (function draw(node, parentOn) {
    if (node.code) {
      const k = KOPPEN.find(c => c.code === node.code);
      const active = node.code === result;
      parts.push(`<g opacity="${active || !v ? 1 : dim}"><title>${node.code}: ${escapeText(tr(k, 'name'))}</title>`
        + `<rect x="${node.x}" y="${node.y - node.h / 2}" width="${node.w}" height="${node.h}" rx="4" fill="${k.color}"`
        + ` stroke="${active ? '#1d2330' : 'rgba(0,0,0,0.35)'}" stroke-width="${active ? 3 : 1}"/>`
        + `<text x="${node.x + node.w / 2}" y="${node.y + 5}" text-anchor="middle" font-weight="700" fill="${textColor(k.color)}">${node.code}</text></g>`);
      return;
    }
    // Branches: elbows from the right side of the question to its yes (up) and no (down) child.
    const x0 = node.x + node.w, xm = x0 + GAP / 2;
    const branches = [[node.yes, true], [node.no, false]].sort(([, a], [, b]) => (node.on && a === node.yesTaken) - (node.on && b === node.yesTaken));
    branches.forEach(([child, isYes]) => {
      const on = node.on && isYes === node.yesTaken;
      parts.push(`<path d="M${x0} ${node.y}H${xm}V${child.y}H${child.x}" fill="none" stroke="${on ? '#2b5fa8' : v ? '#c5ccd6' : '#555'}"`
        + ` stroke-width="${on ? 3.5 : 1.3}"${isYes || on ? '' : ' stroke-dasharray="4 3"'}/>`);
    });
    // yes above and no below the start of the branches, with a white edge so that they stay readable over the lines.
    const lab = (txt, y, on) => `<text x="${x0 + 2}" y="${y}" font-size="10" fill="${on ? '#2b5fa8' : '#888'}"`
      + ` stroke="#fff" stroke-width="3" paint-order="stroke"${on ? ' font-weight="700"' : ''}>${txt}</text>`;
    parts.push(lab(t('yes'), node.y - 4, node.on && node.yesTaken), lab(t('no'), node.y + 11, node.on && !node.yesTaken));

    const top = node.y - node.h / 2;
    parts.push(`<g opacity="${node.on || !v ? 1 : 0.55}">`
      + `<rect x="${node.x}" y="${top}" width="${node.w}" height="${node.h}" rx="5" fill="${node.on ? '#e6eefa' : '#f7f7f7'}"`
      + ` stroke="${node.on ? '#2b5fa8' : '#888'}" stroke-width="${node.on ? 2 : 1}"/>`);
    node.lines.forEach((s, i) => parts.push(`<text x="${node.x + PADX}" y="${top + PADY + (i + 1) * LINE - 4}">${svgSub(s)}</text>`));
    node.values.forEach((s, i) => parts.push(`<text x="${node.x + PADX}" y="${top + PADY + (node.lines.length + i + 1) * LINE - 4}"`
      + ` font-weight="700" fill="${node.yesTaken ? '#1a7f37' : '#b42318'}">${escapeText(s)}</text>`));
    parts.push('</g>');
    draw(node.yes, node.on);
    draw(node.no, node.on);
  }(root));

  svg.setAttribute('viewBox', `0 0 ${Math.ceil(width) + 4} ${height}`);
  svg.style.maxWidth = `${Math.ceil(width) + 4}px`;  // shrunk to the width of the box, never enlarged
  svg.setAttribute('font-size', FS);
  svg.innerHTML = parts.join('');

  // Result and a warning if the map has another class than the tree gives: the observed map of Beck et al. is the majority
  // of the classes of an ensemble of climatologies, not the class of their mean, and the data files are rounded.
  const res = document.getElementById('tree-result');
  const note = document.getElementById('tree-note');
  note.textContent = '';
  if (!v) {
    res.textContent = t('treeEmpty');
  } else {
    const k = KOPPEN.find(c => c.code === result);
    res.innerHTML = `${escapeText(tr(SOURCES[tree.source], 'name'))}: <span class="swatch" style="background:${k.color}"></span>`
      + ` <b>${k.code}</b> ${escapeText(tr(k, 'name'))}`;
    const mapZone = tree.zones && tree.zones[tree.source];
    if (mapZone && mapZone.code !== result) note.textContent = t(tree.source === 0 ? 'treeMismatchObs' : 'treeMismatch')(mapZone.code);
  }

  // Table of the symbols, with the numbers of the three sources.
  const table = document.getElementById('tree-table');
  const head = `<tr><th>${t('symbol')}</th><th>${t('meaning')}</th>`
    + (values ? SOURCES.map((src, s) => `<th class="src${s === tree.source ? ' sel' : ''}">${escapeText(tr(src, 'short'))}</th>`).join('') : '')
    + '</tr>';
  const body = SYMBOLS.map(([sym, show]) => `<tr><td class="sym">${htmlSub(sym)}</td><td>${t('symbols')[sym]}</td>`
    + (values ? values.map((x, s) => `<td class="num${s === tree.source ? ' sel' : ''}">${x ? show(x) : ''}</td>`).join('') : '')
    + '</tr>').join('');
  table.innerHTML = `<thead>${head}</thead><tbody>${body}</tbody>`;
}
