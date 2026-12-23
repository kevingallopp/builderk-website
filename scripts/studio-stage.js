// Design studio: the shared 3D stage (renderer, camera, textures). Each room is its own file, and design-studio.js decides which one is showing.
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RectAreaLightUniformsLib} from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';

export const IN = 0.0254; // inches to metres, the models' unit

export function startStage(stage) {
  const small = matchMedia('(max-width: 899px)').matches;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new THREE.WebGLRenderer({antialias: true, powerPreference: 'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.75 : 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = .94;
  renderer.domElement.setAttribute('role', 'img');
  stage.append(renderer.domElement);
  const camera = new THREE.PerspectiveCamera(48, 1, .06, 60);

  const pmrem = new THREE.PMREMGenerator(renderer), studio = new RoomEnvironment();
  const environment = pmrem.fromScene(studio, .04).texture;
  studio.dispose(); pmrem.dispose();
  RectAreaLightUniformsLib.init();

  // Contact shading on computers only; phones draw the scene directly to stay smooth.
  let composer = null, pass = null, ao = null;
  if (!small) {
    const empty = new THREE.Scene();
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, {type: THREE.HalfFloatType, samples: 4}));
    composer.addPass(pass = new RenderPass(empty, camera));
    ao = new GTAOPass(empty, camera, 512, 512, undefined, {radius: .22, thickness: .08, distanceExponent: 2, distanceFallOff: 1, samples: 24, screenSpaceRadius: false}, {radius: 8, samples: 16});
    ao.blendIntensity = .45; composer.addPass(ao); composer.addPass(new OutputPass());
    // Glass and mirrors stay out of the contact shading, or the wall behind them would turn gray.
    const hide = ao._overrideVisibility.bind(ao);
    ao._overrideVisibility = () => { hide(); ao.scene.traverse(o => { if (o.userData.clear && o.visible) { o.visible = false; ao._visibilityCache.push(o); } }); };
  }

  const controls = new OrbitControls(camera, renderer.domElement);
  Object.assign(controls, {enableDamping: true, dampingFactor: .08, enablePan: false, enableZoom: !small, minDistance: 1.2, maxDistance: 11, maxPolarAngle: Math.PI / 2 - .03});
  if (small) renderer.domElement.style.touchAction = 'pan-y'; // the page keeps scrolling under a vertical swipe

  let room = null, dirty = 3, visible = true, tween = null;
  const touch = () => { dirty = Math.max(dirty, 3); };

  // Textures load once, on first use. sheet is the real size of the picture in inches; surfaces carry their size in metres.
  const loader = new THREE.TextureLoader(), cache = new Map();
  const texture = (url, {color = false, flip = true, sheet} = {}) => {
    if (!cache.has(url)) cache.set(url, loader.loadAsync(url).then(t => {
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.flipY = flip;
      if (sheet) t.repeat.set(1 / (sheet[0] * IN), 1 / (sheet[1] * IN));
      if (color) t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = Math.min(16, renderer.capabilities.getMaxAnisotropy());
      return t;
    }).catch(e => { cache.delete(url); throw e; }));
    return cache.get(url);
  };

  function view(name, now) {
    const v = room?.views[name]; if (!v) return;
    const p = new THREE.Vector3(...v.p), t = new THREE.Vector3(...v.t);
    if (camera.aspect < 1.3) p.sub(t).multiplyScalar(Math.min(v.pull || 1.4, 1.3 / camera.aspect)).add(t);
    if (now || calm.matches) { tween = null; camera.position.copy(p); controls.target.copy(t); controls.update(); touch(); }
    else tween = {start: performance.now(), a: camera.position.clone(), b: controls.target.clone(), p, t};
  }
  function show(next) {
    room = next; if (pass) { pass.scene = room.scene; ao.scene = room.scene; }
    Object.assign(controls, {minAzimuthAngle: -Infinity, maxAzimuthAngle: Infinity, minPolarAngle: 0, maxDistance: 11}, room.limits);
    renderer.domElement.setAttribute('aria-label', room.label);
    view('room', true);
  }

  const size = () => {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
    if (composer) { composer.setSize(w, h); ao.setSize(w, h); }
    touch();
  };
  new ResizeObserver(size).observe(stage); size();
  new IntersectionObserver(e => { visible = e.at(-1).isIntersecting; touch(); }).observe(stage);
  controls.addEventListener('start', () => { tween = null; stage.dispatchEvent(new CustomEvent('moved')); });
  controls.addEventListener('change', touch);

  renderer.setAnimationLoop(now => {
    if (!visible || !room) return;
    if (tween) {
      const f = Math.min((now - tween.start) / 900, 1), s = f * f * (3 - 2 * f);
      camera.position.lerpVectors(tween.a, tween.p, s); controls.target.lerpVectors(tween.b, tween.t, s);
      if (f === 1) tween = null; touch();
    }
    controls.update();
    if (dirty > 0) { dirty--; composer ? composer.render() : renderer.render(room.scene, camera); }
  });
  return {small, environment, texture, touch, view, show, anisotropy: Math.min(16, renderer.capabilities.getMaxAnisotropy())};
}
