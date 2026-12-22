// Design studio: one kitchen, real scale finishes. design-studio.js loads this file when the visitor gets close to it.
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {RectAreaLightUniformsLib} from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

const IN = 0.0254; // inches to metres, the model's unit
const VIEWS = {
  room:    {p: [-2.75, 2.35, -5.75], t: [1.72, .98, -1.95]},
  cooking: {p: [1.35, 1.76, -3.1], t: [1.397, 1.45, -.2]},
  island:  {p: [-.7, 3.35, -5.7],  t: [1.2, .75, -3.1]},
  pantry:  {p: [.6, 1.9, -3.5],    t: [3.45, 1.2, -1.9]},
  floor:   {p: [-1.25, 1.35, -4.6], t: [.55, .05, -1.75]},
};

export async function startKitchen(stage, catalog, first, onProgress) {
  const small = matchMedia('(max-width: 899px)').matches;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new THREE.WebGLRenderer({antialias: true, powerPreference: 'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.75 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .94;
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', '3D kitchen. Drag to look around, or use the view buttons.');
  stage.append(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#d8d2c7');
  const camera = new THREE.PerspectiveCamera(48, 1, .06, 60);

  const pmrem = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, .04).texture;
  scene.environmentIntensity = .65;
  room.dispose(); pmrem.dispose();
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
  RectAreaLightUniformsLib.init();
  const win = new THREE.RectAreaLight(0xeef4ff, 3.5, 3, 2);
  win.position.set(-2, 2.4, -3.4); win.lookAt(2.6, 1.1, -1.5); scene.add(win);

  // Contact shading on computers only; phones draw the scene directly to stay smooth.
  let composer = null, ao = null;
  if (!small) {
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, {type: THREE.HalfFloatType, samples: 4}));
    composer.addPass(new RenderPass(scene, camera));
    ao = new GTAOPass(scene, camera, 512, 512, undefined, {radius: .22, thickness: .08, distanceExponent: 2, distanceFallOff: 1, samples: 24, screenSpaceRadius: false}, {radius: 8, samples: 16});
    ao.blendIntensity = .45; composer.addPass(ao); composer.addPass(new OutputPass());
  }

  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, {enableDamping: true, dampingFactor: .08, enablePan: false, enableZoom: !small, minDistance: 1.2, maxDistance: 11, maxPolarAngle: Math.PI / 2 - .03});
  if (small) renderer.domElement.style.touchAction = 'pan-y'; // the page keeps scrolling under a vertical swipe

  // Textures load once, on first use.
  const loader = new THREE.TextureLoader(), cache = new Map();
  const texture = (url, color, flip = true) => {
    if (!cache.has(url)) cache.set(url, loader.loadAsync(url).then(t => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = flip;
      if (color) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
      return t;
    }).catch(e => { cache.delete(url); throw e; }));
    return cache.get(url);
  };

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
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(FW, FD), new THREE.MeshStandardMaterial({metalness: 0, color: '#c4bfb8', envMapIntensity: .8}));
  floor.rotation.x = -Math.PI / 2; floor.position.set(1.498, .0135, -2.573); floor.receiveShadow = true;
  scene.add(floor);

  let dirty = 3, visible = true, tween = null, job = 0;
  const touch = () => { dirty = Math.max(dirty, 3); };

  async function apply(state) {
    const mine = ++job;
    const f = catalog.floor.options[state.floor], c = catalog.counter.options[state.counter];
    const [map, bump, top] = await Promise.all([texture(f.map, true), texture(f.bump, false), texture(c.map, true, false)]);
    if (mine !== job) return; // a newer choice is already on its way
    for (const t of [map, bump]) t.repeat.set(FW / (f.sheet[0] * IN), FD / (f.sheet[1] * IN));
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

  function view(name, now) {
    const v = VIEWS[name]; if (!v) return;
    const p = new THREE.Vector3(...v.p), t = new THREE.Vector3(...v.t);
    if (camera.aspect < 1.3) p.sub(t).multiplyScalar(Math.min(name === 'room' ? 1.22 : 1.4, 1.3 / camera.aspect)).add(t);
    if (now || calm.matches) { camera.position.copy(p); controls.target.copy(t); controls.update(); touch(); }
    else tween = {start: performance.now(), a: camera.position.clone(), b: controls.target.clone(), p, t};
  }

  const size = () => {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
    if (composer) { composer.setSize(w, h); ao.setSize(w, h); }
    touch();
  };
  const ro = new ResizeObserver(size); ro.observe(stage); size(); view('room', true);
  const io = new IntersectionObserver(e => { visible = e.at(-1).isIntersecting; touch(); }); io.observe(stage);
  controls.addEventListener('start', () => { tween = null; stage.dispatchEvent(new CustomEvent('moved')); });
  controls.addEventListener('change', touch);

  await apply(first);
  renderer.setAnimationLoop(now => {
    if (!visible) return;
    if (tween) {
      const f = Math.min((now - tween.start) / 900, 1), s = f * f * (3 - 2 * f);
      camera.position.lerpVectors(tween.a, tween.p, s); controls.target.lerpVectors(tween.b, tween.t, s);
      if (f === 1) tween = null; touch();
    }
    controls.update();
    if (dirty > 0) { dirty--; composer ? composer.render() : renderer.render(scene, camera); }
  });
  return {apply, view};
}
