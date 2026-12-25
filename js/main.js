import * as THREE from 'three';
import { detectMobile, getDefaultQuality } from './engine/quality.js';
import { createRenderer, applyRendererQuality, resizeViewport } from './engine/renderer.js';
import { createContext } from './engine/context.js';
import { createLoop } from './engine/loop.js';

const errorOverlay = document.getElementById('error-overlay');
const reportedErrors = new Set();

function reportError(source, err) {
  const msg = err instanceof Error ? err.message : String(err);
  const key = `${source}:${msg}`;
  if (reportedErrors.has(key)) return;
  reportedErrors.add(key);

  console.error(`[${source}]`, err);
  if (!errorOverlay) return;
  errorOverlay.classList.add('has-errors');
  const item = document.createElement('div');
  item.className = 'err-item';
  const strong = document.createElement('strong');
  strong.textContent = `[${source}]`;
  const text = document.createTextNode(msg);
  item.appendChild(strong);
  item.appendChild(text);
  errorOverlay.appendChild(item);
}

/**
 * Dynamic import helper.
 * Missing modules (404 / fetch fail) are skipped quietly; real syntax/runtime errors are reported.
 */
async function safeImport(path, label) {
  try {
    return await import(path);
  } catch (err) {
    const msg = String(err && err.message ? err.message : err);
    const isMissing =
      msg.includes('Failed to fetch dynamically imported module') ||
      msg.includes('error loading dynamically imported module') ||
      msg.includes('Unable to resolve specifier') ||
      msg.includes('404');
    if (isMissing) {
      console.info(`[boot] module not ready yet, skipping: ${path}`);
      return null;
    }
    reportError(label || path, err);
    return null;
  }
}

function addFallbackLights(scene) {
  const group = new THREE.Group();
  group.name = 'fallback-lights';

  const hemi = new THREE.HemisphereLight(0xfff6e8, 0x8b7355, 1.15);
  hemi.position.set(1.4, 2.7, 2.2);
  group.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
  sun.position.set(1.8, 3.8, -3.2);
  sun.target.position.set(1.38, 0.6, 2.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 0.5;
  sun.shadow.camera.far = 12;
  sun.shadow.camera.left = -3;
  sun.shadow.camera.right = 3;
  sun.shadow.camera.top = 3;
  sun.shadow.camera.bottom = -3;
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  group.add(sun);
  group.add(sun.target);

  const fill = new THREE.PointLight(0xffe6c2, 1.0, 8, 1.5);
  fill.position.set(1.4, 2.3, 2.2);
  group.add(fill);

  scene.add(group);
  return group;
}

async function createFallbackOrbit(camera, canvas, ctx) {
  try {
    const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(1.385, 1.05, 2.175);
    controls.minDistance = 0.6;
    controls.maxDistance = 8.5;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.update();

    const roomW = ctx.config.room?.width ?? 2.77;
    const roomD = ctx.config.room?.depth ?? 4.35;
    const roomH = ctx.config.room?.height ?? 2.75;

    return () => {
      controls.update();
      // Basic wall auto-cutaway & ceiling visibility for standalone inspection
      const p = camera.position;
      if (ctx.walls.north) ctx.walls.north.visible = p.z > -0.75;
      if (ctx.walls.south) ctx.walls.south.visible = p.z < roomD + 0.05;
      if (ctx.walls.west) ctx.walls.west.visible = p.x > -0.05;
      if (ctx.walls.east) ctx.walls.east.visible = p.x < roomW + 0.05;
      if (ctx.ceiling) ctx.ceiling.visible = ctx.state.showCeiling && p.y < roomH + 0.05;
    };
  } catch (err) {
    console.warn('[boot] fallback OrbitControls unavailable:', err);
    return null;
  }
}

async function boot() {
  const appEl = document.getElementById('app');
  const canvas = document.getElementById('scene-canvas');
  if (!appEl || !canvas) {
    reportError('boot', new Error('Missing #app or #scene-canvas element'));
    return;
  }

  const isMobile = detectMobile();
  const quality = getDefaultQuality(isMobile);

  const renderer = createRenderer(canvas, { quality, isMobile });
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xe9e2d2);

  const camera = new THREE.PerspectiveCamera(
    isMobile ? 60 : 50,
    (appEl.clientWidth || window.innerWidth) / Math.max(1, appEl.clientHeight || window.innerHeight),
    0.05,
    60
  );
  // Default view: doorway looking toward bed & bay window
  camera.position.set(2.55, 1.55, 2.65);
  camera.lookAt(1.15, 1.0, 1.5);
  // Ensure renderer has exact viewport size before postprocessing/lighting initializes
  resizeViewport(renderer, camera, appEl, null);

  const ctx = createContext({
    renderer,
    scene,
    camera,
    canvas,
    quality,
    isMobile,
    reportError,
  });

  const loop = createLoop(ctx);
  let lighting = null;
  let ui = null;

  // Optional early progress hook if UI loader module exports setProgress
  const loaderMod = await safeImport('./ui/loader.js', 'ui/loader');
  let setProgress = () => {};
  if (loaderMod && typeof loaderMod.setProgress === 'function') {
    setProgress = (p, text) => {
      try {
        loaderMod.setProgress(p, text);
      } catch (e) {
        console.warn('[ui.setProgress]', e);
      }
    };
  }
  setProgress(0.05, '初始化渲染引擎...');

  // 1. UV helper + Palette + Material Library
  const uvMod = await safeImport('./materials/uv.js', 'materials/uv');
  if (uvMod && typeof uvMod.boxUV === 'function') {
    ctx.setUVImpl(uvMod.boxUV);
  }

  const paletteMod = await safeImport('./config/palette.js', 'config/palette');
  if (paletteMod) {
    ctx.config.palette = paletteMod.default || paletteMod.PALETTE || paletteMod;
  }
  setProgress(0.18, '生成程序化材质...');

  const matLibMod = await safeImport('./materials/library.js', 'materials/library');
  if (matLibMod && typeof matLibMod.createMaterialLibrary === 'function') {
    try {
      ctx.lib = await matLibMod.createMaterialLibrary(ctx);
    } catch (err) {
      reportError('materials/library', err);
    }
  }
  setProgress(0.35, '搭建房间结构...');

  // 2. Room config + Shell
  const roomCfgMod = await safeImport('./config/room.js', 'config/room');
  if (roomCfgMod) {
    ctx.config.room = roomCfgMod.ROOM || roomCfgMod.default || roomCfgMod;
  }

  const shellMod = await safeImport('./room/shell.js', 'room/shell');
  if (shellMod && typeof shellMod.buildShell === 'function') {
    try {
      shellMod.buildShell(ctx);
    } catch (err) {
      reportError('room/shell', err);
    }
  }
  setProgress(0.5, '布置木作与柜体...');

  // 3. Casework
  const caseworkCfgMod = await safeImport('./config/casework.js', 'config/casework');
  if (caseworkCfgMod) {
    ctx.config.casework =
      caseworkCfgMod.caseworkConfig || caseworkCfgMod.CASEWORK || caseworkCfgMod.default || caseworkCfgMod;
  }

  const caseworkMod = await safeImport('./furniture/casework/index.js', 'furniture/casework');
  if (caseworkMod && typeof caseworkMod.buildCasework === 'function') {
    try {
      caseworkMod.buildCasework(ctx);
    } catch (err) {
      reportError('furniture/casework', err);
    }
  }
  setProgress(0.68, '铺陈床品与软装...');

  // 4. Softgoods
  const softCfgMod = await safeImport('./config/soft.js', 'config/soft');
  if (softCfgMod) {
    ctx.config.soft = softCfgMod.SOFT || softCfgMod.default || softCfgMod;
  }

  const softMod = await safeImport('./furniture/soft/index.js', 'furniture/soft');
  if (softMod && typeof softMod.buildSoft === 'function') {
    try {
      softMod.buildSoft(ctx);
    } catch (err) {
      reportError('furniture/soft', err);
    }
  }
  setProgress(0.82, '布置光影与氛围...');

  // 5. Lighting
  const lightingCfgMod = await safeImport('./config/lighting.js', 'config/lighting');
  if (lightingCfgMod) {
    ctx.config.lighting =
      lightingCfgMod.lightingConfig || lightingCfgMod.LIGHTING || lightingCfgMod.default || lightingCfgMod;
  }

  const lightingMod = await safeImport('./lighting/index.js', 'lighting');
  if (lightingMod && typeof lightingMod.createLighting === 'function') {
    try {
      lighting = await lightingMod.createLighting(ctx);
      loop.setLighting(lighting);
    } catch (err) {
      reportError('lighting', err);
      addFallbackLights(scene);
    }
  } else {
    addFallbackLights(scene);
  }
  setProgress(0.92, '初始化交互界面...');

  // 6. Cameras + UI
  const camCfgMod = await safeImport('./config/cameras.js', 'config/cameras');
  if (camCfgMod) {
    ctx.config.cameras = camCfgMod.cameras || camCfgMod.CAMERAS || camCfgMod.default || camCfgMod;
  }

  const uiMod = await safeImport('./ui/index.js', 'ui');
  if (uiMod && typeof uiMod.setProgress === 'function' && !loaderMod) {
    setProgress = (p, text) => {
      try {
        uiMod.setProgress(p, text);
      } catch (e) {
        console.warn('[ui.setProgress]', e);
      }
    };
  }
  if (uiMod && typeof uiMod.createUI === 'function') {
    try {
      ui = await uiMod.createUI(ctx);
      loop.setUI(ui);
    } catch (err) {
      reportError('ui', err);
      loop.setFallbackUpdate(await createFallbackOrbit(camera, canvas, ctx));
    }
  } else {
    loop.setFallbackUpdate(await createFallbackOrbit(camera, canvas, ctx));
  }

  // Quality switching wiring
  ctx.on('quality', (q) => {
    applyRendererQuality(renderer, q, ctx.isMobile);
    if (lighting && typeof lighting.setQuality === 'function') {
      lighting.setQuality(q);
    }
    resizeViewport(renderer, camera, appEl, lighting);
  });

  // Resize handling
  const onResize = () => resizeViewport(renderer, camera, appEl, lighting);
  window.addEventListener('resize', onResize);
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(onResize);
    ro.observe(appEl);
  }
  onResize();

  setProgress(1.0, '准备就绪');
  loop.start();

  window.__APP__ = { ctx, lighting, ui, loop };
}

window.addEventListener('error', (e) => {
  reportError('window', e.error || e.message);
});
window.addEventListener('unhandledrejection', (e) => {
  reportError('promise', e.reason);
});

boot().catch((err) => reportError('boot', err));
