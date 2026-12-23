// BuilderK design studio: the panel of finishes. The 3D rooms are in studio-kitchen.js and studio-bath.js, on the stage in studio-stage.js.
// The page lists every finish in plain text too, so it reads without this file.
const $ = s => document.querySelector(s);
const TEX = '/images/studio/';

const plank = (name, id, size, sheet) => ({name, size, kind: 'lvp', map: `${TEX}${id}.jpg`, bump: `${TEX}${id}-b.jpg`, sheet, rough: .56});
const tile = (name, id, rough, tone) => ({name, size: '24 × 48 in', kind: 'tile', map: `${TEX}${id}.jpg`, bump: TEX + 'tile-b.jpg', sheet: [72, 96], rough, tone});
const paint = (name, color, rough = .32) => ({name, color, rough, chip: color || '#e4e5e1'});
const quartz = (name, id, rough) => ({name, map: `${TEX}${id}.jpg`, rough});
const glazed = (name, kind, tile, color, grout = '#c9c5bb', vary = 5) => ({name, kind, tile, color, grout, vary, rough: .24, chip: color});
const front = (name, kind, color, chip) => ({name, kind, color, chip});

const FLOOR = {label: 'Floor', kinds: {
  lvp: ['LVP', 'Wood look planks', 'Luxury vinyl plank. Wood look, warm underfoot and easy to live with around water and sand.', 'oak-natural'],
  tile: ['Porcelain tile', '24 × 48 in, thin joints', 'Large porcelain tile with thin grout joints. Hard, cool underfoot and simple to clean.', 'ivory']}, options: {
  'oak-natural': plank('Natural oak', 'oak-natural', '7 × 48 in', [98, 96]), 'oak-light': plank('Light oak', 'oak-light', '9 × 60 in', [108, 120]),
  'oak-gray': plank('Weathered gray', 'oak-gray', '7 × 48 in', [98, 96]), walnut: plank('Walnut', 'walnut', '7 × 48 in', [98, 96]),
  ivory: tile('Ivory stone', 't-ivory', .5, '#d6cebe'), taupe: tile('Vein cut taupe', 't-taupe', .46, '#b3a490'), concrete: tile('Soft concrete', 't-concrete', .56, '#a9a8a3'), marble: tile('White marble look', 't-marble', .22, '#e3e1db')}};
const COUNTER = {label: 'Counter', zoom: 340, options: {white: quartz('White, gray vein', 'q-white', .25), warm: quartz('Warm white, gold vein', 'q-warm', .25), gray: quartz('Soft gray', 'q-gray', .3), black: quartz('Black', 'q-black', .25)}};
const LAYOUTS = {square: ['Square', '4 × 4 in'], subway: ['Subway', '3 × 6 in'], vertical: ['Stacked', '2 × 8 in']};

const GLAZES = {white: ['White', '#eceae4'], ivory: ['Ivory', '#ded5c2'], sand: ['Sand', '#baa98e'], sage: ['Soft sage', '#94a38d'], blue: ['Muted blue', '#8098a5'], charcoal: ['Charcoal', '#4a5252', '#8d8d88']};
const PAINTS = {white: ['White', '#e4e3dd'], ivory: ['Ivory', '#ddd5c3'], greige: ['Greige', '#a99e90'], sage: ['Sage', '#7d8973'], navy: ['Navy', '#283c50'], graphite: ['Graphite', '#363d42']};
const OAKS = {natural: ['Natural oak', [1.22, 1.32, 1.5], '#b8956c'], smoked: ['Smoked oak', '#b3bad4', '#7d6652'], dark: ['Dark oak', '#767c98', '#4f4037']};
const each = (from, prefix, make) => Object.fromEntries(Object.entries(from).map(([k, v]) => [prefix + k, make(...v)]));

const lower = o => o.name.toLowerCase();
const floorWords = o => `${o.name} ${o.kind === 'lvp' ? 'LVP' : 'porcelain'}, ${o.size}`;
const ROOMS = {
  kitchen: {
    name: 'Kitchen', key: 'bk-studio-1', file: './studio-kitchen.js', bytes: 3.4e6, start: 'Soft green',
    catalog: {
      floor: FLOOR,
      cab: {label: 'Cabinets', options: {white: paint('White', null), ivory: paint('Ivory', '#ddd5c3'), greige: paint('Greige', '#a99e90'), sage: paint('Sage', '#7d8973'), navy: paint('Navy', '#283c50'), graphite: paint('Graphite', '#363d42')}},
      counter: COUNTER,
      splash: {label: 'Backsplash', layouts: LAYOUTS, options: {white: paint('White', null, .21), ivory: paint('Ivory', '#ded5c2', .21), sand: paint('Sand', '#baa98e', .28), sage: paint('Soft sage', '#94a38d', .24), blue: paint('Muted blue', '#8098a5', .24), charcoal: paint('Charcoal', '#404949', .3)}},
    },
    looks: {
      'Coastal light': {floor: 'oak-light', cab: 'white', counter: 'white', splash: 'white', layout: 'subway'},
      'Warm modern': {floor: 'taupe', cab: 'greige', counter: 'warm', splash: 'ivory', layout: 'vertical'},
      'Soft green': {floor: 'oak-natural', cab: 'sage', counter: 'warm', splash: 'ivory', layout: 'vertical'},
      'Bold navy': {floor: 'marble', cab: 'navy', counter: 'white', splash: 'white', layout: 'square'},
    },
    cameras: {room: 'Whole room', floor: 'Floor up close', island: 'Island', cooking: 'Cooking wall', pantry: 'Pantry'},
    words: (o, s) => [['Floor', floorWords(o.floor)], ['Cabinets', o.cab.name], ['Counter', `Quartz, ${lower(o.counter)}`], ['Backsplash', `${LAYOUTS[s.layout].slice(0, 2).join(' ')}, ${lower(o.splash)}`]],
  },
  bathroom: {
    name: 'Bathroom', key: 'bk-studio-bath-1', file: './studio-bath.js', bytes: 2.7e6, start: 'Warm oak',
    catalog: {
      floor: FLOOR,
      shower: {label: 'Shower', kinds: {
        large: ['Large tile', '24 × 48 in', 'Porcelain from floor to ceiling. Fewer joints to clean.', 'lg-ivory'],
        stacked: ['Stacked', '3 × 12 in', 'Glazed tile in straight vertical lines. An easy way to bring in color.', 'st-white'],
        square: ['Square', '4 × 4 in', 'Small glazed squares with a classic look.', 'sq-white']}, options: {
        ...Object.fromEntries(['ivory', 'taupe', 'concrete', 'marble'].map(k => ['lg-' + k, {...FLOOR.options[k], kind: 'large'}])),
        ...each(GLAZES, 'st-', (n, c, g) => glazed(n, 'stacked', [3, 12], c, g)), ...each(GLAZES, 'sq-', (n, c, g) => glazed(n, 'square', [4, 4], c, g))}},
      vanity: {label: 'Vanity', kinds: {
        shaker: ['Shaker', 'Painted', 'Painted doors with a framed panel. It stands on the floor.', 'sh-white'],
        slab: ['Flat', 'Floating oak', 'Oak drawers with a smooth front. It hangs on the wall, so the floor runs under it.', 'fl-natural'],
        fluted: ['Fluted', 'Floating oak', 'Oak drawers with a ribbed front. It hangs on the wall, so the floor runs under it.', 'ft-natural']}, options: {
        ...each(PAINTS, 'sh-', (n, c) => front(n, 'shaker', c, c)), ...each(OAKS, 'fl-', (n, c, h) => front(n, 'slab', c, h)), ...each(OAKS, 'ft-', (n, c, h) => front(n, 'fluted', c, h))}},
      counter: COUNTER,
      metal: {label: 'Metal', note: 'Faucets, shower, mirror frames, lights and door pull change together.', options: {
        nickel: {name: 'Satin nickel', color: '#bcbfbc', rough: .3, chip: 'linear-gradient(135deg, #d9dbd8, #9ea19e 55%, #c9cbc8)'}, brass: {name: 'Brushed brass', color: '#c2a067', rough: .28, chip: 'linear-gradient(135deg, #dcc08a, #a4844d 55%, #cfb077)'},
        black: {name: 'Matte black', color: '#1f2223', rough: .45, metalness: .5, chip: 'linear-gradient(135deg, #3a3e3f, #1b1e1f 55%, #303334)'}}},
    },
    looks: {
      'Warm oak': {floor: 'ivory', shower: 'lg-ivory', vanity: 'ft-natural', counter: 'white', metal: 'brass'},
      'Coastal blue': {floor: 'oak-light', shower: 'st-blue', vanity: 'sh-white', counter: 'white', metal: 'nickel'},
      'Classic marble': {floor: 'marble', shower: 'lg-marble', vanity: 'sh-navy', counter: 'white', metal: 'brass'},
      'Modern black': {floor: 'concrete', shower: 'lg-concrete', vanity: 'fl-smoked', counter: 'white', metal: 'black'},
    },
    cameras: {room: 'Whole room', vanity: 'Vanity', shower: 'Shower', floor: 'Floor up close', detail: 'Counter up close'},
    words: o => [['Floor', floorWords(o.floor)], ['Shower walls', o.shower.map ? `${o.shower.name} porcelain, 24 × 48 in` : `${o.shower.kind === 'square' ? 'Square' : 'Stacked'} ${o.shower.tile.join(' × ')} in, ${lower(o.shower)}`], ['Vanity', o.vanity.kind === 'shaker' ? `Shaker, ${lower(o.vanity)}` : `Floating, ${o.vanity.kind === 'slab' ? 'flat' : 'fluted'}, ${lower(o.vanity)}`], ['Counter', `Quartz, ${lower(o.counter)}`], ['Metal', o.metal.name]],
  },
};

const btn = (text, on, click) => { const b = document.createElement('button'); b.type = 'button'; b.append(text); b.setAttribute('aria-pressed', !!on); b.onclick = click; return b; };
const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
for (const r of Object.values(ROOMS)) {
  r.state = {...r.looks[r.start]}; r.tab = 'floor';
  try { const s = JSON.parse(localStorage.getItem(r.key)); if (s) for (const k in r.state) if ((k === 'layout' ? LAYOUTS : r.catalog[k].options)[s[k]]) r.state[k] = s[k]; } catch {}
}
let now = location.hash === '#bathroom' ? 'bathroom' : 'kitchen', view3d = null, starting = null;
const words = r => r.words(Object.fromEntries(Object.entries(r.catalog).map(([k, c]) => [k, c.options[r.state[k]]])), r.state);

async function change(patch) {
  const r = ROOMS[now]; Object.assign(r.state, patch); draw();
  try { localStorage.setItem(r.key, JSON.stringify(r.state)); } catch {}
  try { await r.scene?.apply(r.state); } catch { $('#copied').textContent = 'That finish did not load. Please tap it again.'; }
}
function draw() {
  const held = document.activeElement?.dataset?.k, r = ROOMS[now], {state, tab} = r, cat = r.catalog[tab], parts = []; let list = Object.entries(cat.options);
  $('#rooms').replaceChildren(...Object.entries(ROOMS).map(([k, x]) => { const b = btn(x.name, k === now, () => open(k)); b.dataset.k = 'room-' + k; return b; }));
  $('#tabs').replaceChildren(...Object.entries(r.catalog).map(([k, c]) => { const b = btn(c.label, k === tab, () => { r.tab = k; draw(); }); b.dataset.k = 'tab-' + k; return b; }));
  const choices = (rows, on, pick) => { const row = el('div', '', 'kind' + (Object.keys(rows).length > 2 ? ' three' : '')); for (const [k, [name, line]] of Object.entries(rows)) { const b = btn(name, k === on, () => k !== on && pick(k)); b.append(el('small', line)); b.dataset.k = 'kind-' + k; row.append(b); } return row; };
  if (cat.kinds) {
    const kind = cat.options[state[tab]].kind, same = k => { const id = Object.keys(cat.options).find(i => cat.options[i].kind === k && i.split('-').slice(1).join() === state[tab].split('-').slice(1).join()); return tab === 'floor' ? cat.kinds[k][3] : id || cat.kinds[k][3]; };
    parts.push(choices(cat.kinds, kind, k => change({[tab]: same(k)})), el('p', cat.kinds[kind][2], 'why')); list = list.filter(([, o]) => o.kind === kind);
  }
  if (cat.layouts) parts.push(choices(cat.layouts, state.layout, k => change({layout: k})));
  if (cat.note) parts.push(el('p', cat.note, 'why'));
  const grid = el('div', '', 'swatches' + (list[0][1].map ? '' : ' paint'));
  for (const [id, o] of list) {
    const chip = el('i'); chip.style.background = o.map ? `url(${o.map}) 30% 30% / ${cat.zoom || 400}px` : o.chip;
    const b = btn(chip, state[tab] === id, () => change({[tab]: id})); b.append(o.name); if (o.size) b.append(el('small', o.size)); b.dataset.k = tab + id; grid.append(b);
  }
  parts.push(grid); $('#options').replaceChildren(...parts);
  $('#presets').replaceChildren(...Object.entries(r.looks).map(([n, l]) => { const b = btn(n, Object.keys(l).every(k => l[k] === state[k]), () => change(l)); b.dataset.k = 'look-' + n; return b; }));
  $('#picks-title').textContent = 'Your ' + r.name.toLowerCase();
  $('#picks').replaceChildren(...words(r).flatMap(([a, b]) => [el('dt', a), el('dd', b)]));
  if (held) document.querySelector(`[data-k="${held}"]`)?.focus();
}
$('#copy').onclick = async () => {
  const r = ROOMS[now], text = `My BuilderK ${r.name.toLowerCase()}\n` + words(r).map(w => w.join(': ')).join('\n');
  try { await navigator.clipboard.writeText(text); $('#copied').textContent = 'Copied. Paste it in a text or an email and bring it to your first call.'; }
  catch { $('#copied').textContent = 'Your browser blocked the copy. Your picks are listed above.'; }
};

const stage = $('#stage'), wait = $('#wait'), cams = $('#views'), press = k => { for (const b of cams.children) b.setAttribute('aria-pressed', b.dataset.v === k); };
function cameras() {
  cams.replaceChildren(...Object.entries(ROOMS[now].cameras).map(([k, name]) => { const b = btn(name, k === 'room', () => { view3d?.view(k); press(k); }); b.dataset.v = k; return b; })); cams.scrollLeft = 0;
}
stage.addEventListener('moved', () => press(''));
// Each room loads once, the first time it is opened.
async function load(k) {
  const r = ROOMS[k], bar = $('#bar'), say = v => { if (now === k && bar) bar.value = v; };
  document.documentElement.dataset.room = '';
  if (!r.scene) { wait.classList.remove('done'); $('#wait-text').textContent = 'Loading the ' + r.name.toLowerCase(); say(4); }
  try {
    const base = view3d = await (starting ||= import('./studio-stage.js').then(m => m.startStage(stage))); say(20);
    r.scene ||= await (r.loading ||= import(r.file).then(m => m.loadRoom(base, r.catalog, (a, b) => say(20 + 75 * Math.min(1, a / (b || r.bytes))))));
    await r.scene.apply(r.state); if (now !== k) return;
    base.show(r.scene); press('room'); wait.classList.add('done'); document.documentElement.dataset.room = k;
  } catch (e) { r.loading = null; console.error(e); if (now === k) wait.replaceChildren(el('p', 'The 3D view needs a browser with WebGL. You can still pick your finishes here.')); }
}
function open(k) {
  if (k === now) return; now = k; draw(); cameras(); $('#copied').textContent = 'Bring them to your first call. We price the real products with you.';
  history.replaceState(null, '', k === 'kitchen' ? location.pathname + location.search : '#' + k);
  if (seen) load(k);
}
addEventListener('hashchange', () => { const k = location.hash.slice(1); if (ROOMS[k]) open(k); });
let seen = false; draw(); cameras();
const near = new IntersectionObserver(es => { if (!es.some(e => e.isIntersecting)) return; near.disconnect(); seen = true; load(now); }, {rootMargin: '700px 0px'});
near.observe(stage);
