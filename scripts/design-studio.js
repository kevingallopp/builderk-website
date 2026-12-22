// BuilderK design studio: the panel of finishes. The 3D kitchen itself is in studio-kitchen.js.
// The page lists every finish in plain text too, so it reads without this file.
const $ = s => document.querySelector(s);
const TEX = '/images/studio/';

const plank = (name, id, size, sheet) => ({name, size, kind: 'lvp', map: `${TEX}${id}.jpg`, bump: `${TEX}${id}-b.jpg`, sheet, rough: .56});
const tile = (name, id, rough) => ({name, size: '24 × 48 in', kind: 'tile', map: `${TEX}${id}.jpg`, bump: TEX + 'tile-b.jpg', sheet: [72, 96], rough});
const paint = (name, color, rough = .32) => ({name, color, rough, chip: color || '#e4e5e1'});
const CATALOG = {
  floor: {label: 'Floor', options: {
    'oak-natural': plank('Natural oak', 'oak-natural', '7 × 48 in', [98, 96]), 'oak-light': plank('Light oak', 'oak-light', '9 × 60 in', [108, 120]),
    'oak-gray': plank('Weathered gray', 'oak-gray', '7 × 48 in', [98, 96]), walnut: plank('Walnut', 'walnut', '7 × 48 in', [98, 96]),
    ivory: tile('Ivory stone', 't-ivory', .5), taupe: tile('Vein cut taupe', 't-taupe', .46), concrete: tile('Soft concrete', 't-concrete', .56), marble: tile('White marble look', 't-marble', .22)}},
  cab: {label: 'Cabinets', options: {white: paint('White', null), ivory: paint('Ivory', '#ddd5c3'), greige: paint('Greige', '#a99e90'), sage: paint('Sage', '#7d8973'), navy: paint('Navy', '#283c50'), graphite: paint('Graphite', '#363d42')}},
  counter: {label: 'Counter', options: {
    white: {name: 'White, gray vein', map: TEX + 'q-white.jpg', rough: .25}, warm: {name: 'Warm white, gold vein', map: TEX + 'q-warm.jpg', rough: .25},
    gray: {name: 'Soft gray', map: TEX + 'q-gray.jpg', rough: .3}, black: {name: 'Black', map: TEX + 'q-black.jpg', rough: .25}}},
  splash: {label: 'Backsplash', options: {white: paint('White', null, .21), ivory: paint('Ivory', '#ded5c2', .21), sand: paint('Sand', '#baa98e', .28), sage: paint('Soft sage', '#94a38d', .24), blue: paint('Muted blue', '#8098a5', .24), charcoal: paint('Charcoal', '#404949', .3)}},
};
const LAYOUTS = {square: ['Square', '4 × 4 in'], subway: ['Subway', '3 × 6 in'], vertical: ['Stacked', '2 × 8 in']};
const KINDS = {lvp: ['LVP', 'Wood look planks', 'Luxury vinyl plank. Wood look, warm underfoot and easy to live with around water and sand.'], tile: ['Porcelain tile', '24 × 48 in, thin joints', 'Large porcelain tile with thin grout joints. Hard, cool underfoot and simple to clean.']};
const LOOKS = {
  'Coastal light': {floor: 'oak-light', cab: 'white', counter: 'white', splash: 'white', layout: 'subway'},
  'Warm modern': {floor: 'taupe', cab: 'greige', counter: 'warm', splash: 'ivory', layout: 'vertical'},
  'Soft green': {floor: 'oak-natural', cab: 'sage', counter: 'warm', splash: 'ivory', layout: 'vertical'},
  'Bold navy': {floor: 'marble', cab: 'navy', counter: 'white', splash: 'white', layout: 'square'},
};
const CAMERAS = {room: 'Whole room', floor: 'Floor up close', island: 'Island', cooking: 'Cooking wall', pantry: 'Pantry'};
{
  const KEY = 'bk-studio-1', state = {...LOOKS['Soft green']};
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) for (const k in state) if ((k === 'layout' ? LAYOUTS : CATALOG[k].options)[s[k]]) state[k] = s[k]; } catch {}
  let tab = 'floor', kitchen = null;
  const btn = (text, on, click) => { const b = document.createElement('button'); b.type = 'button'; b.append(text); b.setAttribute('aria-pressed', !!on); b.onclick = click; return b; };
  const small = t => { const s = document.createElement('small'); s.textContent = t; return s; };
  const words = () => {
    const f = CATALOG.floor.options[state.floor], l = LAYOUTS[state.layout];
    return [['Floor', `${f.name} ${f.kind === 'lvp' ? 'LVP' : 'porcelain'}, ${f.size}`], ['Cabinets', CATALOG.cab.options[state.cab].name], ['Counter', `Quartz, ${CATALOG.counter.options[state.counter].name.toLowerCase()}`], ['Backsplash', `${l[0]} ${l[1]}, ${CATALOG.splash.options[state.splash].name.toLowerCase()}`]];
  };
  async function change(patch) {
    Object.assign(state, patch); draw();
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
    try { await kitchen?.apply(state); } catch { $('#copied').textContent = 'That finish did not load. Please tap it again.'; }
  }
  function draw() {
    const held = document.activeElement?.dataset?.k;
    $('#tabs').replaceChildren(...Object.entries(CATALOG).map(([k, c]) => btn(c.label, k === tab, () => { tab = k; draw(); })));
    const box = $('#options'), parts = [], cat = CATALOG[tab]; let list = Object.entries(cat.options);
    if (tab === 'floor') {
      const kind = cat.options[state.floor].kind, row = document.createElement('div'); row.className = 'kind';
      for (const [k, [name, line]] of Object.entries(KINDS)) { const b = btn(name, k === kind, () => k !== kind && change({floor: k === 'lvp' ? 'oak-natural' : 'ivory'})); b.append(small(line)); row.append(b); }
      const why = document.createElement('p'); why.className = 'why'; why.textContent = KINDS[kind][2];
      parts.push(row, why); list = list.filter(([, o]) => o.kind === kind);
    }
    if (tab === 'splash') {
      const row = document.createElement('div'); row.className = 'kind three';
      for (const [k, [name, line]] of Object.entries(LAYOUTS)) { const b = btn(name, k === state.layout, () => change({layout: k})); b.append(small(line)); row.append(b); }
      parts.push(row);
    }
    const grid = document.createElement('div'); grid.className = 'swatches' + (list[0][1].map ? '' : ' paint');
    for (const [id, o] of list) {
      const chip = document.createElement('i'); chip.style.background = o.map ? `url(${o.map}) 30% 30% / ${tab === 'counter' ? 340 : 400}px` : o.chip;
      const b = btn(chip, state[tab] === id, () => change({[tab]: id})); b.append(o.name); if (o.size) b.append(small(o.size)); b.dataset.k = tab + id; grid.append(b);
    }
    parts.push(grid); box.replaceChildren(...parts);
    $('#presets').replaceChildren(...Object.entries(LOOKS).map(([n, l]) => btn(n, Object.keys(l).every(k => l[k] === state[k]), () => change(l))));
    $('#picks').replaceChildren(...words().flatMap(([a, b]) => { const t = document.createElement('dt'), d = document.createElement('dd'); t.textContent = a; d.textContent = b; return [t, d]; }));
    if (held) document.querySelector(`[data-k="${held}"]`)?.focus();
  }
  draw();
  $('#copy').onclick = async () => {
    const text = 'My BuilderK kitchen\n' + words().map(w => w.join(': ')).join('\n');
    try { await navigator.clipboard.writeText(text); $('#copied').textContent = 'Copied. Paste it in a text or an email and bring it to your first call.'; }
    catch { $('#copied').textContent = 'Your browser blocked the copy. Your picks are listed above.'; }
  };
  const cams = $('#views'), press = k => { for (const b of cams.children) b.setAttribute('aria-pressed', b.dataset.v === k); };
  for (const [k, name] of Object.entries(CAMERAS)) { const b = btn(name, k === 'room', () => { kitchen?.view(k); press(k); }); b.dataset.v = k; cams.append(b); }
  const stage = $('#stage'), wait = $('#wait'); stage.addEventListener('moved', () => press(''));
  const near = new IntersectionObserver(async es => {
    if (!es.some(e => e.isIntersecting)) return; near.disconnect();
    try {
      const {startKitchen} = await import('./studio-kitchen.js'); $('#bar').value = 20;
      kitchen = await startKitchen(stage, CATALOG, {...state}, (a, b) => { $('#bar').value = 20 + 75 * Math.min(1, a / (b || 3.4e6)); });
      await kitchen.apply(state); wait.classList.add('done'); document.documentElement.dataset.kitchen = 'ready';
    } catch (e) { console.error(e); wait.replaceChildren(Object.assign(document.createElement('p'), {textContent: 'The 3D view needs a browser with WebGL. You can still pick your finishes here.'})); }
  }, {rootMargin: '700px 0px'});
  near.observe(stage);
}
