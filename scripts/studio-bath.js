// Design studio: the bathroom. An example room drawn here in metres: vanity wall, walk in shower and floor.
// The vanities, faucets and shower fittings come from studio-bath.glb.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Reflector} from 'three/addons/objects/Reflector.js';

const IN = 0.0254, W = 3.7, D = 3.3, H = 2.74; // room size; the vanity wall is z 0 and the camera stands at -z
const PONY = [2.007, 2.135], FRONT = -1.15, CURB = .15, GLASS = 2.14; // low wall between vanity and shower, glass line, curb, glass top
const VIEWS = {
  room:   {p: [1.5, 1.72, -4.05], t: [1.9, 1.08, -.3], pull: 1.25},
  vanity: {p: [1.5, 1.6, -2.55],  t: [.92, 1.12, -.2]},
  shower: {p: [1.75, 1.7, -3.1],  t: [2.95, 1.2, -.3]},
  floor:  {p: [.95, 1.5, -3.6],   t: [1.75, .1, -1.35]},
  detail: {p: [1.55, 1.42, -1.5], t: [1.42, .93, -.28], pull: 1.15},
};

// Flat surfaces with their picture coordinates in metres, so a 24 x 48 in tile measures 24 x 48 in on any wall.
class Faces {
  p = []; n = []; t = []; i = [];
  add(o, u, v, a0, a1, b0, b1, holes = []) {
    const xs = [...new Set([a0, a1, ...holes.flatMap(h => [h[0], h[1]])])].sort((x, y) => x - y), ys = [...new Set([b0, b1, ...holes.flatMap(h => [h[2], h[3]])])].sort((x, y) => x - y);
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (let x = 0; x < xs.length - 1; x++) for (let y = 0; y < ys.length - 1; y++) {
      const cx = (xs[x] + xs[x + 1]) / 2, cy = (ys[y] + ys[y + 1]) / 2;
      if (holes.some(h => cx > h[0] && cx < h[1] && cy > h[2] && cy < h[3])) continue;
      const k = this.p.length / 3;
      for (const [a, b] of [[xs[x], ys[y]], [xs[x + 1], ys[y]], [xs[x + 1], ys[y + 1]], [xs[x], ys[y + 1]]]) { this.p.push(...o.map((c, q) => c + u[q] * a + v[q] * b)); this.n.push(...n); this.t.push(a, b); }
      this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
    return this;
  }
  mesh(material, shadow = false) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.t, 2)); g.setIndex(this.i);
    const m = new THREE.Mesh(g, material); m.receiveShadow = true; m.castShadow = shadow; return m;
  }
}
const UP = [0, 1, 0], X = [1, 0, 0], _X = [-1, 0, 0], Z = [0, 0, 1], _Z = [0, 0, -1];

// Small glazed tile and mosaic, drawn at real size: tone, joints and rounded edges.
function drawTile({size: [tw, th], color, grout, vary = 5, joint = .125, px = 1024, seed = 7}) {
  const sheet = 24, s = px / sheet, make = () => { const c = document.createElement('canvas'); c.width = c.height = px; return c; };
  const map = make(), bump = make(), a = map.getContext('2d'), b = bump.getContext('2d');
  a.fillStyle = grout; a.fillRect(0, 0, px, px); b.fillStyle = '#404040'; b.fillRect(0, 0, px, px);
  const base = new THREE.Color(color), hsl = base.getHSL({}, THREE.SRGBColorSpace), rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let y = 0; y < sheet / th; y++) for (let x = 0; x < sheet / tw; x++) {
    const X0 = (x * tw + joint / 2) * s, Y0 = (y * th + joint / 2) * s, w = (tw - joint) * s, h = (th - joint) * s, l = Math.min(98, hsl.l * 100 + (rnd() - .5) * vary);
    a.fillStyle = `hsl(${hsl.h * 360} ${hsl.s * 100}% ${l}%)`; a.fillRect(X0, Y0, w, h);
    b.fillStyle = '#a0a0a0'; b.fillRect(X0, Y0, w, h); b.fillStyle = '#e0e0e0'; b.fillRect(X0 + 2, Y0 + 2, w - 4, h - 4);
  }
  return [map, bump].map((c, i) => { const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(1 / (sheet * IN)); if (!i) t.colorSpace = THREE.SRGBColorSpace; return t; });
}

export async function loadRoom({small, environment, texture, touch, anisotropy}, catalog, onProgress) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#d8d2c7'); scene.environment = environment; scene.environmentIntensity = .44;
  const std = o => new THREE.MeshStandardMaterial({metalness: 0, roughness: .7, ...o});
  const paint = std({color: '#d9d3c8', roughness: .85}), trim = std({color: '#efede8', roughness: .45}), wall = std({roughness: .4}), recess = std({roughness: .4}), pan = std({roughness: .5, color: '#b4afa7'}), floor = std({color: '#c6c1ba', envMapIntensity: .8}), stone = std({roughness: .25});
  const metal = std({metalness: 1, roughness: .3, envMap: environment, envMapIntensity: 1.25}), glow = new THREE.MeshBasicMaterial({color: '#fbfcff'});
  const box = (x0, x1, y0, y1, z0, z1, m, shadow = true) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), b = new THREE.Mesh(g, m); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); b.castShadow = shadow; b.receiveShadow = true; scene.add(b); return b; };

  // Room shell. Every surface faces in, so the wall on the camera side never blocks the view.
  const win = [1.5, 2.4, 1.02, 2.24], niche = [W - 3.36, W - 2.56, 1.14, 1.47], shell = new Faces();
  shell.add([W, 0, 0], _X, UP, W - PONY[0] - .03, W, 0, H).add([0, 0, 0], _Z, UP, 0, D, 0, H, [win]).add([W, 0, -D], Z, UP, 0, D + FRONT - .05, 0, H).add([0, 0, -D], X, UP, 0, W, 0, H).add([0, H, -D], X, Z, 0, W, 0, D);
  scene.add(shell.mesh(paint));
  // Window: drywall returns, a white frame and frosted daylight.
  scene.add(new Faces().add([-.11, win[2], -win[0]], X, _Z, 0, .11, 0, win[1] - win[0]).add([-.11, win[3], -win[1]], X, Z, 0, .11, 0, win[1] - win[0]).add([-.11, 0, -win[0]], X, UP, 0, .11, win[2], win[3]).add([0, 0, -win[1]], _X, UP, 0, .11, win[2], win[3]).mesh(trim));
  scene.add(new Faces().add([-.1, 0, 0], _Z, UP, win[0], win[1], win[2], win[3]).mesh(glow));
  scene.add(new Faces().add([-.085, 0, 0], _Z, UP, win[0], win[1], win[2], win[3], [[win[0] + .045, (win[0] + win[1]) / 2 - .018, win[2] + .045, win[3] - .045], [(win[0] + win[1]) / 2 + .018, win[1] - .045, win[2] + .045, win[3] - .045]]).mesh(trim));
  box(-.1, .025, win[2] - .022, win[2], -win[1] - .02, -win[0] + .02, stone);
  // Baseboard, 5 1/4 in.
  const B = .133, T = .015, base = new Faces(), behind = new Faces().add([W, 0, -T], _X, UP, W - PONY[0], W, 0, B).add([W, B, -T], _X, Z, W - PONY[0], W, 0, T).mesh(trim);
  scene.add(behind); // only floating vanities show the base behind them
  base.add([T, 0, 0], _Z, UP, 0, D, 0, B).add([0, B, 0], X, _Z, 0, T, 0, D).add([W - T, 0, -D], Z, UP, 0, D + FRONT - .05, 0, B).add([W - T, B, FRONT - .05], X, _Z, 0, T, 0, D + FRONT - .05).add([0, 0, -D + T], X, UP, 0, 1.2, 0, B).add([0, 0, -D + T], X, UP, 2.3, W, 0, B);
  scene.add(base.mesh(trim));
  // Entry door, seen in the mirrors.
  scene.add(new Faces().add([0, 0, -D + .02], X, UP, 1.2, 2.3, 0, 2.53, [[1.29, 2.21, 0, 2.44]]).add([0, 0, -D + .006], X, UP, 1.29, 2.21, 0, 2.44, [[1.41, 2.09, .22, 1], [1.41, 2.09, 1.14, 2.3]]).mesh(trim), new Faces().add([0, 0, -D + .001], X, UP, 1.41, 2.09, .22, 2.3).mesh(std({color: '#d5d1c9'})));
  for (const x of [.95, 2.75]) for (const z of [-1.6, -2.7]) { const l = new THREE.Mesh(new THREE.CircleGeometry(.06, 32), glow); l.rotation.x = Math.PI / 2; l.position.set(x, H - .004, z); scene.add(l); }

  // Shower: tiled walls with a niche, low wall, curb and floor.
  const N = .09, tiled = new Faces(), x0 = W - niche[1], x1 = W - niche[0];
  tiled.add([W, 0, 0], _X, UP, 0, W - PONY[1], .05, H, [niche]).add([W, 0, 0], _X, UP, W - PONY[1], W - PONY[0] - .03, 1.03, H).add([W, 0, FRONT - .05], Z, UP, 0, -FRONT + .05, 0, H);
  scene.add(new Faces().add([W, 0, N], _X, UP, ...niche).add([x0, 0, N], _Z, UP, 0, N, niche[2], niche[3]).add([x1, 0, 0], Z, UP, 0, N, niche[2], niche[3]).add([x0, niche[3], 0], X, Z, 0, x1 - x0, 0, N).mesh(recess)); // a touch darker, as a real niche reads
  tiled.add([PONY[1], 0, 0], _Z, UP, 0, -FRONT + .05, .05, 1.03).add([PONY[0], 0, FRONT - .05], Z, UP, 0, -FRONT + .05, 0, 1.03).add([PONY[1], 0, FRONT - .05], _X, UP, 0, PONY[1] - PONY[0], 0, 1.03);
  tiled.add([W, 0, FRONT - .05], _X, UP, 0, W - PONY[1], 0, CURB - .02).add([PONY[1], 0, FRONT + .05], X, UP, 0, W - PONY[1], 0, CURB - .02);
  scene.add(tiled.mesh(wall));
  const caps = [box(PONY[0] - .012, PONY[1] + .012, 1.03, 1.05, FRONT - .062, 0, stone), box(PONY[1], W, CURB - .02, CURB, FRONT - .062, FRONT + .062, stone), box(x0, x1, niche[2] - .001, niche[2] + .014, -.006, N, stone, false)];
  for (const c of caps) { const p = c.geometry.attributes.position, uv = c.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, .2 + (p.getX(i) + c.position.x) / 3, .1 + (p.getZ(i) + p.getY(i)) / 1.5); }
  scene.add(new Faces().add([PONY[1], .05, 0], X, _Z, 0, W - PONY[1], 0, -FRONT).mesh(pan));
  scene.add(new Faces().add([0, 0, 0], X, _Z, 0, W, 0, D).mesh(floor));

  // Glass: side panel on the low wall, fixed front panel and door.
  const clear = std({color: '#dfeeea', roughness: .03, transparent: true, opacity: .07, depthWrite: false, side: THREE.DoubleSide, envMap: environment, envMapIntensity: 1.6}), edge = std({color: '#8fb5aa', roughness: .2, transparent: true, opacity: .55, depthWrite: false});
  const gx = (PONY[0] + PONY[1]) / 2, pane = (o, u, a0, a1, b0, b1) => {
    const m = new Faces().add(o, u, UP, a0, a1, b0, b1).mesh(clear); m.receiveShadow = false; m.userData.clear = true; m.renderOrder = 2; scene.add(m);
    const strip = (a, a2, b, b2) => { const s = u[0] ? box(a, a2, b, b2, o[2] - .005, o[2] + .005, edge, false) : box(o[0] - .005, o[0] + .005, b, b2, o[2] - a2, o[2] - a, edge, false); s.userData.clear = true; s.renderOrder = 3; };
    strip(a0, a0 + .003, b0, b1); strip(a1 - .003, a1, b0, b1); strip(a0, a1, b1 - .004, b1);
  };
  pane([gx, 0, 0], _Z, .003, -FRONT, 1.052, GLASS); pane([0, 0, FRONT], X, PONY[1] + .012, 2.95, CURB + .002, GLASS); pane([0, 0, FRONT], X, gx, PONY[1] + .012, 1.052, GLASS); pane([0, 0, FRONT], X, 2.957, W - .012, CURB + .012, GLASS);
  box(PONY[1], 2.95, CURB, CURB + .012, FRONT - .008, FRONT + .008, metal, false); box(gx - .008, gx + .008, 1.05, 1.062, FRONT, 0, metal, false); box(gx - .008, gx + .008, 1.05, GLASS, -.012, 0, metal, false);

  // Towel bar on the long wall.
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(.009, .009, .62, 20), metal); bar.rotation.x = Math.PI / 2; bar.position.set(W - .07, 1.25, -2.0); bar.castShadow = true; scene.add(bar);
  for (const z of [-1.72, -2.28]) { const k = new THREE.Mesh(new THREE.CylinderGeometry(.011, .02, .07, 20), metal); k.rotation.z = Math.PI / 2; k.position.set(W - .035, 1.25, z); scene.add(k); }
  const cloth = std({color: '#cfc8ba', roughness: .97}), fold = (dx, y0, w) => { const pts = []; for (let i = 0; i <= 24; i++) pts.push(new THREE.Vector2(-w / 2 + w * i / 24, Math.sin(i * 1.05) * .0035)); const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(p.x, p.y) : s.moveTo(p.x, p.y)); pts.reverse().forEach(p => s.lineTo(p.x, p.y + .011)); const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, {depth: 1.262 - y0, bevelEnabled: false}), cloth); m.rotation.set(-Math.PI / 2, 0, Math.PI / 2); m.position.set(W - .07 + dx, y0, -2.0); m.castShadow = m.receiveShadow = true; scene.add(m); };
  fold(-.002, .66, .4); fold(.021, .74, .4); const top = new THREE.Mesh(new THREE.CylinderGeometry(.0165, .0165, .4, 24, 1, true, 0, Math.PI), cloth); top.rotation.set(Math.PI / 2, -Math.PI / 2, 0); top.position.set(W - .07, 1.258, -2.0); scene.add(top);

  // Light: daylight from the window side, warm light at the mirrors, soft fill from the camera side.
  scene.add(new THREE.HemisphereLight(0xfffaf2, 0x7a746a, .24));
  const sun = new THREE.DirectionalLight(0xf1f5ff, 1.25); sun.position.set(-2.4, 3.5, -4.1); sun.target.position.set(2.1, .6, -.5);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 2048); Object.assign(sun.shadow.camera, {left: -3.4, right: 3.4, top: 3.2, bottom: -3.2, near: .1, far: 12}); sun.shadow.normalBias = .004; sun.shadow.bias = -.0003; sun.shadow.radius = 4;
  scene.add(sun, sun.target);
  const day = new THREE.RectAreaLight(0xeef4ff, 4.2, .9, 1.2); day.position.set(.02, 1.63, -1.95); day.lookAt(3, 1.1, -1.4); scene.add(day);
  for (const x of [.546, 1.46]) { const l = new THREE.PointLight(0xffdcae, 1.1, 2.4, 2); l.position.set(x, 2.12, -.3); scene.add(l); }
  for (const [x, z, p] of [[2.9, -.6, 3.4], [1.25, -1.5, 3], [2.5, -2.3, 3.4]]) { const l = new THREE.SpotLight(0xfff0dc, p, 5, 1.05, 1, 2); l.position.set(x, H - .02, z); l.target.position.set(x, 0, z); scene.add(l, l.target); }

  const gltf = await new GLTFLoader().loadAsync('/models/studio-bath.glb', e => onProgress(e.loaded, e.total));
  const inside = std({roughness: 1}), backs = [box(.03, 1.98, .13, .86, -.5, -.49, inside, false), box(.14, 1.87, .002, .13, -.38, -.37, inside, false)]; // the inside of the painted cabinets, seen only through the door gaps
  const styles = [], coat = [], oak = [], tops = [stone];
  gltf.scene.traverse(o => {
    if (!o.isMesh) return; const {style, part} = o.userData, m = o.material; o.castShadow = o.receiveShadow = true;
    if (style) styles.push(o);
    if (part === 'metal') o.material = metal; else if (part === 'paint') coat.push(m); else if (part === 'oak') oak.push(m); else if (part === 'counter') tops.push(m);
    if (m.name === 'Lamp') { m.emissive.set('#ffe9c8'); m.emissiveIntensity = 1.6; o.castShadow = false; }
    for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) m[k].anisotropy = anisotropy;
  });
  scene.add(gltf.scene);

  // Both mirrors share one plane, so one reflection serves the two.
  const mirrors = new Faces().add([0, 0, 0], X, UP, -.86, -.231, 1.19, 2.09).add([0, 0, 0], X, UP, -1.776, -1.145, 1.19, 2.09).mesh(paint).geometry;
  const mirror = new Reflector(mirrors, {clipBias: .002, textureWidth: small ? 768 : 1536, textureHeight: small ? 768 : 1536, color: 0xc4c8c4});
  mirror.rotation.y = Math.PI; mirror.position.z = -.046; mirror.userData.clear = true; scene.add(mirror);

  const drawn = new Map(), tile = (key, o) => { if (!drawn.has(key)) { const t = drawTile(o); t.forEach(x => { x.anisotropy = anisotropy; }); drawn.set(key, t); } return drawn.get(key); };
  const turned = new Map(), turn = t => { if (!turned.has(t)) { const c = t.clone(); c.rotation = Math.PI / 2; turned.set(t, c); } return turned.get(t); }; // large wall tile lies with its long side level

  let job = 0;
  async function apply(state) {
    const mine = ++job, pick = k => catalog[k].options[state[k]], f = pick('floor'), s = pick('shower'), v = pick('vanity'), c = pick('counter'), h = pick('metal');
    const [map, bump, top, wmap, wbump] = await Promise.all([texture(f.map, {color: true, sheet: f.sheet}), texture(f.bump, {sheet: f.sheet}), texture(c.map, {color: true, flip: false}), ...(s.map ? [texture(s.map, {color: true, sheet: s.sheet}), texture(s.bump, {sheet: s.sheet})] : [])]);
    if (mine !== job) return; // a newer choice is already on its way
    Object.assign(floor, {map, bumpMap: bump, bumpScale: f.kind === 'lvp' ? 1.1 : .8, roughness: f.rough});
    const [m, b] = s.map ? [turn(wmap), turn(wbump)] : tile(state.shower, {size: s.tile, color: s.color, grout: s.grout, vary: s.vary});
    Object.assign(wall, {map: m, bumpMap: b, bumpScale: s.map ? .8 : .3, roughness: s.rough}); wall.color.set(s.map ? '#dcd8d1' : '#efede8');
    Object.assign(recess, {map: m, bumpMap: b, bumpScale: wall.bumpScale, roughness: s.rough}); recess.color.copy(wall.color).multiplyScalar(.66);
    const [pm, pb] = tile('pan' + (f.tone || ''), {size: [2, 2], color: f.tone || '#d6d1c6', grout: '#a8a298', vary: 7});
    Object.assign(pan, {map: pm, bumpMap: pb, bumpScale: 1.2});
    for (const x of tops) { x.map = top; x.color.set('#ffffff'); x.roughness = c.rough; }
    for (const o of styles) o.visible = o.userData.style === v.kind;
    const painted = v.kind === 'shaker'; for (const b of backs) b.visible = painted; behind.visible = !painted; if (painted) inside.color.set(v.color).multiplyScalar(.3);
    for (const x of painted ? coat : oak) { Array.isArray(v.color) ? x.color.setRGB(...v.color) : x.color.set(v.color); if (x.name === 'Paint') x.roughness = .5; }
    metal.color.set(h.color); metal.roughness = h.rough; metal.metalness = h.metalness ?? 1;
    for (const x of [floor, wall, recess, pan, ...tops]) x.needsUpdate = true;
    touch();
  }
  const side = Math.PI - 1.1; // the visitor stays on the open side of the room
  return {scene, views: VIEWS, limits: {minAzimuthAngle: side, maxAzimuthAngle: -side, minPolarAngle: .5, maxDistance: 6.5}, label: '3D bathroom. Drag to look around, or use the view buttons.', apply};
}
