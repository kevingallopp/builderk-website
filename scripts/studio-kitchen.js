// Design studio: the kitchen. studio-stage.js holds the camera and the renderer.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

const VIEWS = {
  room:    {p: [-2.75, 2.35, -5.75], t: [1.72, .98, -1.95], pull: 1.22},
  cooking: {p: [1.35, 1.76, -3.1], t: [1.397, 1.45, -.2]},
  island:  {p: [-.7, 3.35, -5.7],  t: [1.2, .75, -3.1]},
  pantry:  {p: [.6, 1.9, -3.5],    t: [3.45, 1.2, -1.9]},
  floor:   {p: [-1.25, 1.35, -4.6], t: [.55, .05, -1.75]},
};

export async function loadRoom({small, environment, texture, touch}, catalog, onProgress) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#d8d2c7');
  scene.environment = environment;
  scene.environmentIntensity = .65;
  scene.add(new THREE.HemisphereLight(0xfff9ee, 0x68717c, .24));
  const sun = new THREE.DirectionalLight(0xecf3ff, 1.4);
  sun.position.set(-3, 3.4, -3.5); sun.target.position.set(1.4, .8, -1.8);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, {left: -6, right: 6, top: 6, bottom: -6, near: .1, far: 18});
  sun.shadow.normalBias = .003; sun.shadow.bias = -.0003;
  scene.add(sun, sun.target);
  for (const x of [.65, 2.55]) for (const z of [-1.2, -3.7]) {
    const lamp = new THREE.PointLight(0xffe4c5, 3, 4, 2); lamp.position.set(x, 2.74, z); scene.add(lamp);
  }
  const win = new THREE.RectAreaLight(0xeef4ff, 3.5, 3, 2);
  win.position.set(-2, 2.4, -3.4); win.lookAt(2.6, 1.1, -1.5); scene.add(win);

  const gltf = await new GLTFLoader().loadAsync('/models/studio-kitchen.glb', e => onProgress(e.loaded, e.total));
  const groups = {cab: [], counter: [], splash: []}, base = new Map(), layouts = [];
  gltf.scene.traverse(o => {
    if (o.name === 'BK_Static_Warm_gray_grout') o.visible = false; // slab edge under the old floor
    if (o.name === 'BK_Ceiling' || o.name === 'BK_RecessedLights') o.visible = false;
    if (o.userData.splash_layout) layouts.push(o);
    if (!o.isMesh) return;
    o.castShadow = !o.userData.splash_layout; o.receiveShadow = true;
    if (o.material.name === 'Appliance_satin_steel_v05') { o.material.envMap = scene.environment; o.material.envMapIntensity = 1.8; }
    if (o.material.name === 'Plaster') o.material.color.set('#d3cabb'); // warm wall, so white cabinets still read as white
    const g = groups[o.userData.finish_group];
    if (g) { o.material = o.material.clone(); g.push(o.material); base.set(o.material, o.material.color.clone()); }
  });
  scene.add(gltf.scene);

  // The floor is one flat surface with its own real size, so a 7 in plank measures 7 in.
  const FW = 6.093, FD = 6.703;
  const plane = new THREE.PlaneGeometry(FW, FD), uv = plane.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * FW, uv.getY(i) * FD);
  const floor = new THREE.Mesh(plane, new THREE.MeshStandardMaterial({metalness: 0, color: '#c4bfb8', envMapIntensity: .8}));
  floor.rotation.x = -Math.PI / 2; floor.position.set(1.498, .0135, -2.573); floor.receiveShadow = true;
  scene.add(floor);

  let job = 0;
  async function apply(state) {
    const mine = ++job;
    const f = catalog.floor.options[state.floor], c = catalog.counter.options[state.counter];
    const [map, bump, top] = await Promise.all([texture(f.map, {color: true, sheet: f.sheet}), texture(f.bump, {sheet: f.sheet}), texture(c.map, {color: true, flip: false})]);
    if (mine !== job) return; // a newer choice is already on its way
    Object.assign(floor.material, {map, bumpMap: bump, bumpScale: f.kind === 'lvp' ? 1.1 : .8, roughness: f.rough});
    floor.material.needsUpdate = true;
    for (const m of groups.counter) { m.map = top; m.color.set('#ffffff'); m.roughness = c.rough; m.needsUpdate = true; }
    for (const key of ['cab', 'splash']) for (const m of groups[key]) {
      const o = catalog[key].options[state[key]];
      o.color ? m.color.set(o.color) : m.color.copy(base.get(m)); m.roughness = o.rough;
    }
    for (const o of layouts) o.visible = o.userData.splash_layout === state.layout;
    touch();
  }

  return {scene, views: VIEWS, label: '3D kitchen. Drag to look around, or use the view buttons.', apply};
}
