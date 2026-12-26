// V3 Scene light rig:
// - Sun DirectionalLight (from north bay window treated as south-facing: -z, slightly east +x)
//   Shadow penumbra radius adapts dynamically to blindMount ('flush' sharp vs 'inset' soft)
// - Window skylight RectAreaLight (with RectAreaLightUniformsLib.init()), modulated softly by blindDrop
// - Soft HemisphereLight bounce fill
// - Subtle hallway spill light outside the east door, modulated by doorAngle (0 when closed!)
// - Practical indoor lights bound dynamically to ctx.anchors (4-direction night composition):
//   pendant (2700K center, smooth main + soft ceiling dapple on high),
//   nightLamp (2400K east bedside), deskLamp (3000K south desk SpotLight),
//   chestLamp (2400K west chest PointLight with soft shadow on high),
//   tvScreen (6500K outward-facing SpotLight — zero self-reflection on screen; V3: bound to gamingMode),
//   shelfLight (V3: 3000K display-shelf wall-wash PointLight, distance 2.6, decay 1.8, no shadow),
//   figureLight (V3: 3800K Ra95 showcase niche PointLight, distance 1.4, decay 1.6, no shadow).
// V3: shelfLight + figureLight are both driven by the single 'shelfLight' lamp toggle.

import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { kelvinToColor } from './colorTemp.js';

let rectAreaLibReady = false;

function getAnchorWorldPosition(THREE, anchorObj, out = new THREE.Vector3()) {
  if (!anchorObj) return null;
  if (typeof anchorObj.updateWorldMatrix === 'function') {
    anchorObj.updateWorldMatrix(true, false);
  }
  if (typeof anchorObj.getWorldPosition === 'function') {
    return anchorObj.getWorldPosition(out);
  }
  if (anchorObj.position && anchorObj.position.isVector3) {
    return out.copy(anchorObj.position);
  }
  if (anchorObj.isVector3) {
    return out.copy(anchorObj);
  }
  return null;
}

export function createLightRig(ctx, cfg) {
  const { THREE, scene } = ctx;

  if (!rectAreaLibReady) {
    RectAreaLightUniformsLib.init();
    rectAreaLibReady = true;
  }

  const root = new THREE.Group();
  root.name = 'lighting_rig';
  scene.add(root);

  const room = ctx.config?.room || cfg.roomDefaults;
  const roomW = room.width ?? 2.77;
  const roomD = room.depth ?? 4.35;
  const bay = room.bayWindow || cfg.roomDefaults.bayWindow;

  const bayXMin = bay.x0 ?? bay.xMin ?? 0.67;
  const bayXMax = bay.x1 ?? bay.xMax ?? 2.08;
  const bayYMin = bay.sillY ?? bay.yMin ?? 0.50;
  const bayYMax = bay.topY ?? bay.yMax ?? 2.35;
  const bayZOuter = bay.glassZ ?? bay.zOuter ?? -0.78;

  const bayCenterX = (bayXMin + bayXMax) * 0.5;
  const bayCenterY = (bayYMin + bayYMax) * 0.5;
  const bayWidth = Math.max(0.5, (bayXMax - bayXMin) - 0.08);
  const bayHeight = Math.max(0.5, (bayYMax - bayYMin) - 0.08);

  // Target center for sun shadow frustum (covers bay window + room interior)
  const roomTarget = new THREE.Vector3(roomW * 0.5, 1.05, roomD * 0.42);
  const frustum = cfg.sunShadowFrustum;

  // --- 1. Sun DirectionalLight ---
  const sunLight = new THREE.DirectionalLight(0xfff5e4, 6.7);
  sunLight.name = 'sun_directional';
  sunLight.castShadow = true;
  sunLight.target.position.copy(roomTarget);

  const sc = sunLight.shadow.camera;
  sc.left = frustum.left;
  sc.right = frustum.right;
  sc.top = frustum.top;
  sc.bottom = frustum.bottom;
  sc.near = frustum.near;
  sc.far = frustum.far;
  sc.updateProjectionMatrix();

  root.add(sunLight);
  root.add(sunLight.target);

  // --- 2. Window Skylight RectAreaLight ---
  // Emits along local -Z; Y-rotation PI turns -Z into +Z (into room),
  // X-rotation -0.18 tilts ~10 deg downward onto bay alcove, bed, rug, and floor.
  const windowLight = new THREE.RectAreaLight(0xeef6ff, 3.35, bayWidth, bayHeight);
  windowLight.name = 'window_skylight';
  windowLight.position.set(bayCenterX, bayCenterY, bayZOuter + 0.05);
  windowLight.rotation.order = 'YXZ';
  windowLight.rotation.set(-0.18, Math.PI, 0);

  if (ctx.anchors && ctx.anchors.windowGlass) {
    const wp = getAnchorWorldPosition(THREE, ctx.anchors.windowGlass);
    if (wp) {
      windowLight.position.set(wp.x, wp.y, wp.z + 0.02);
    }
  }
  root.add(windowLight);

  // --- 3. Hemisphere Bounce Fill ---
  const hemiLight = new THREE.HemisphereLight(0xf3f7ff, 0x8d613b, 0.34);
  hemiLight.name = 'hemi_bounce';
  hemiLight.position.set(roomW * 0.5, 2.7, roomD * 0.5);
  root.add(hemiLight);

  // --- 4. Hallway ambient fill outside east door (zero bleed when door is closed) ---
  const doorCfg = room.door || cfg.roomDefaults.door;
  const doorZ =
    doorCfg.z0 !== undefined && doorCfg.z1 !== undefined
      ? (doorCfg.z0 + doorCfg.z1) * 0.5
      : (doorCfg.zCenter ?? 2.54);
  const hallwayLight = new THREE.PointLight(0xfff1dc, 0.46, 5.5, 1.8);
  hallwayLight.name = 'hallway_fill';
  hallwayLight.position.set(roomW + 1.05, 2.15, doorZ);
  hallwayLight.castShadow = false;
  root.add(hallwayLight);

  // --- 5. Anchor-driven indoor practical lights ---
  const practicalGroup = new THREE.Group();
  practicalGroup.name = 'lighting_practicals';
  root.add(practicalGroup);

  const practicals = {
    pendantMain: null,
    pendantDapple: null,
    nightLamp: null,
    deskLamp: null,
    chestLamp: null,
    tvScreen: null,
    shelfLight: null,
    figureLight: null,
  };

  let currentQuality = ctx.quality || 'high';
  let elapsedTime = 0;
  let lastTvBaseIntensity = 0;
  let lastShelfBaseIntensity = 0;
  let lastFigureBaseIntensity = 0;

  // V3: gamingMode state ('hidden' | 'gaming') — gates the rolling-cart screen glow
  let gamingMode = ctx.state?.gamingMode === 'gaming' ? 'gaming' : 'hidden';
  let gamingBlend = gamingMode === 'gaming' ? 1.0 : 0.0;
  let targetGamingBlend = gamingBlend;

  // Dynamic room geometry states that affect light propagation
  let mountBlend = ctx.state?.blindMount === 'inset' ? 1.0 : 0.0; // 0 = flush, 1 = inset
  let targetMountBlend = mountBlend;
  let blindDrop = typeof ctx.state?.blindDrop === 'number' ? ctx.state.blindDrop : 1.0;
  let doorAngle = typeof ctx.state?.doorAngle === 'number' ? ctx.state.doorAngle : 35;

  function applySunShadowRadius() {
    const qCfg = cfg.quality[currentQuality] || cfg.quality.high;
    const rFlush = qCfg.sunShadowRadiusFlush ?? 1.15;
    const rInset = qCfg.sunShadowRadiusInset ?? 2.25;
    sunLight.shadow.radius = rFlush + (rInset - rFlush) * mountBlend;
  }

  function clearPracticals() {
    while (practicalGroup.children.length > 0) {
      const child = practicalGroup.children[0];
      practicalGroup.remove(child);
      if (child.shadow && child.shadow.map) {
        child.shadow.map.dispose();
      }
    }
    practicals.pendantMain = null;
    practicals.pendantDapple = null;
    practicals.nightLamp = null;
    practicals.deskLamp = null;
    practicals.chestLamp = null;
    practicals.tvScreen = null;
    practicals.shelfLight = null;
    practicals.figureLight = null;
  }

  function bindAnchors() {
    clearPracticals();
    const anchors = ctx.anchors || {};
    const qCfg = cfg.quality[currentQuality] || cfg.quality.high;
    const split = cfg.pendantSplit || { mainRatio: 0.84, dappleRatio: 0.16, dappleDistance: 2.35 };
    const falloff = cfg.practicalFalloff || {
      shelfLight: { distance: 2.6, decay: 1.8 },
      figureLight: { distance: 1.4, decay: 1.6 },
    };

    // Update windowLight position & size if windowGlass anchor exists
    if (anchors.windowGlass) {
      const wp = getAnchorWorldPosition(THREE, anchors.windowGlass);
      if (wp) {
        windowLight.position.set(wp.x, wp.y, wp.z + 0.02);
      }
      const ud = anchors.windowGlass.userData;
      if (ud && ud.width > 0.2 && ud.height > 0.2) {
        windowLight.width = ud.width;
        windowLight.height = ud.height;
      }
    }

    // 5a. Pendant (center rattan chandelier, 2700K)
    if (anchors.pendant) {
      const pos = getAnchorWorldPosition(THREE, anchors.pendant);
      if (pos) {
        const mainLight = new THREE.PointLight(0xffb86c, 0, 9.5, 2.0);
        mainLight.name = 'practical_pendant_main';
        kelvinToColor(THREE, cfg.practicalKelvin.pendant, mainLight.color);
        mainLight.position.set(pos.x, pos.y - 0.04, pos.z);
        mainLight.castShadow = false;
        practicalGroup.add(mainLight);
        practicals.pendantMain = mainLight;

        if (qCfg.pendantShadow) {
          const dappleLight = new THREE.PointLight(0xffb86c, 0, split.dappleDistance, 2.0);
          dappleLight.name = 'practical_pendant_dapple';
          kelvinToColor(THREE, cfg.practicalKelvin.pendant, dappleLight.color);
          dappleLight.position.set(pos.x, pos.y + 0.03, pos.z);
          dappleLight.castShadow = true;

          const mapSize = qCfg.pendantShadowSize || 512;
          dappleLight.shadow.mapSize.set(mapSize, mapSize);
          dappleLight.shadow.camera.near = 0.06;
          dappleLight.shadow.camera.far = split.dappleDistance + 0.35;
          dappleLight.shadow.bias = qCfg.pendantShadowBias;
          dappleLight.shadow.normalBias = qCfg.pendantShadowNormalBias;
          dappleLight.shadow.radius = qCfg.pendantShadowRadius ?? 4.5;

          practicalGroup.add(dappleLight);
          practicals.pendantDapple = dappleLight;
        }
      }
    }

    // 5b. Bedside Mushroom Lamp (east, 2400K soft amber PointLight)
    if (anchors.nightLamp) {
      const pos = getAnchorWorldPosition(THREE, anchors.nightLamp);
      if (pos) {
        const light = new THREE.PointLight(0xffa44b, 0, 4.2, 1.55);
        light.name = 'practical_nightLamp';
        kelvinToColor(THREE, cfg.practicalKelvin.nightLamp, light.color);
        light.position.set(
          Math.min(pos.x, roomW - 0.32),
          pos.y + 0.03,
          pos.z
        );
        light.castShadow = false;
        practicalGroup.add(light);
        practicals.nightLamp = light;
      }
    }

    // 5c. Monitor Desk Lamp (south, 3000K downward SpotLight)
    if (anchors.deskLamp) {
      const pos = getAnchorWorldPosition(THREE, anchors.deskLamp);
      if (pos) {
        const light = new THREE.SpotLight(0xffcb8a, 0, 4.2, Math.PI * 0.44, 0.85, 1.75);
        light.name = 'practical_deskLamp';
        kelvinToColor(THREE, cfg.practicalKelvin.deskLamp, light.color);
        light.position.copy(pos);
        light.target.position.set(pos.x, 0.72, Math.max(3.6, pos.z - 0.16));
        light.castShadow = false;
        practicalGroup.add(light);
        practicalGroup.add(light.target);
        practicals.deskLamp = light;
      }
    }

    // 5d. Vintage Chest Table Lamp (west, 2400K PointLight — V2 §7)
    // Illuminates Wall Art A/B and lower half of vintage oak ladder shelf warmly.
    // High quality enables soft shadows; near=0.15 clears the φ0.26m pleated shade cleanly.
    if (anchors.chestLamp) {
      const pos = getAnchorWorldPosition(THREE, anchors.chestLamp);
      if (pos) {
        const light = new THREE.PointLight(0xffa44b, 0, 2.8, 2.0);
        light.name = 'practical_chestLamp';
        kelvinToColor(THREE, cfg.practicalKelvin.chestLamp, light.color);
        // Gently clear west wall (x=0) so wall art & plaster glow warmly without white hot-spot
        light.position.set(Math.max(pos.x, 0.25), pos.y, pos.z);

        const useShadow = Boolean(qCfg.chestLampShadow);
        light.castShadow = useShadow;
        if (useShadow) {
          const mapSize = qCfg.chestLampShadowSize || 512;
          light.shadow.mapSize.set(mapSize, mapSize);
          light.shadow.camera.near = 0.15;
          light.shadow.camera.far = 3.0;
          light.shadow.bias = qCfg.chestLampShadowBias;
          light.shadow.normalBias = qCfg.chestLampShadowNormalBias;
          light.shadow.radius = qCfg.chestLampShadowRadius ?? 3.5;
        }

        practicalGroup.add(light);
        practicals.chestLamp = light;
      }
    }

    // 5e. TV Screen Subtle Glow (6500K outward SpotLight facing +x into room)
    // V3: bound to gamingMode — only emits when the rolling cart is pulled out.
    if (anchors.tvScreen) {
      const pos = getAnchorWorldPosition(THREE, anchors.tvScreen);
      if (pos) {
        const spot = new THREE.SpotLight(0xd9e8ff, 0, 3.4, Math.PI * 0.46, 0.92, 1.8);
        spot.name = 'practical_tvScreen';
        kelvinToColor(THREE, cfg.practicalKelvin.tvScreen, spot.color);
        spot.position.set(pos.x + 0.03, pos.y, pos.z);
        spot.target.position.set(pos.x + 1.8, pos.y - 0.25, pos.z);
        spot.castShadow = false;
        practicalGroup.add(spot);
        practicalGroup.add(spot.target);
        practicals.tvScreen = spot;
      }
    }

    // 5f. V3 Display-Shelf Wall-Wash Strip (west, 3000K PointLight, distance 2.6, decay 1.8)
    // Washes the west wall & ladder-shelf contents; no shadow for soft indirect feel.
    if (anchors.shelfLight) {
      const pos = getAnchorWorldPosition(THREE, anchors.shelfLight);
      if (pos) {
        const sf = falloff.shelfLight || { distance: 2.6, decay: 1.8 };
        const light = new THREE.PointLight(0xffc98a, 0, sf.distance, sf.decay);
        light.name = 'practical_shelfLight';
        kelvinToColor(THREE, cfg.practicalKelvin.shelfLight, light.color);
        // Keep slightly off the west wall so the wash reads as indirect bounce
        light.position.set(Math.max(pos.x, 0.22), pos.y, pos.z);
        light.castShadow = false;
        practicalGroup.add(light);
        practicals.shelfLight = light;
      }
    }

    // 5g. V3 Showcase Niche Lamp (3800K Ra95 high-CRI PointLight, distance 1.4, decay 1.6)
    // Makes the 3 anime figures pop crisply inside the glass niche; no shadow.
    if (anchors.figureLight) {
      const pos = getAnchorWorldPosition(THREE, anchors.figureLight);
      if (pos) {
        const ff = falloff.figureLight || { distance: 1.4, decay: 1.6 };
        const light = new THREE.PointLight(0xfff0d8, 0, ff.distance, ff.decay);
        light.name = 'practical_figureLight';
        kelvinToColor(THREE, cfg.practicalKelvin.figureLight, light.color);
        light.position.set(Math.max(pos.x, 0.20), pos.y, pos.z);
        light.castShadow = false;
        practicalGroup.add(light);
        practicals.figureLight = light;
      }
    }
  }

  function setQuality(q) {
    currentQuality = q || 'high';
    const qCfg = cfg.quality[currentQuality] || cfg.quality.high;

    const sz = qCfg.sunShadowSize || 2048;
    if (sunLight.shadow.mapSize.x !== sz || sunLight.shadow.mapSize.y !== sz) {
      sunLight.shadow.mapSize.set(sz, sz);
      if (sunLight.shadow.map) {
        sunLight.shadow.map.dispose();
        sunLight.shadow.map = null;
      }
    }
    sunLight.shadow.bias = qCfg.sunShadowBias;
    sunLight.shadow.normalBias = qCfg.sunShadowNormalBias;
    applySunShadowRadius();

    bindAnchors();
  }

  function setBlindMount(mount, instant = false) {
    targetMountBlend = mount === 'inset' ? 1.0 : 0.0;
    if (instant) {
      mountBlend = targetMountBlend;
      applySunShadowRadius();
    }
  }

  function setBlindDrop(drop) {
    if (typeof drop === 'number' && Number.isFinite(drop)) {
      blindDrop = Math.max(0, Math.min(1, drop));
    }
  }

  function setDoorAngle(deg) {
    if (typeof deg === 'number' && Number.isFinite(deg)) {
      doorAngle = Math.max(0, Math.min(85, deg));
    }
  }

  // V3: gamingMode setter (also driven by the 'gamingMode' event via ctx.on)
  function setGamingMode(mode, instant = false) {
    gamingMode = mode === 'gaming' ? 'gaming' : 'hidden';
    targetGamingBlend = gamingMode === 'gaming' ? 1.0 : 0.0;
    if (instant) {
      gamingBlend = targetGamingBlend;
    }
  }

  // V3: individual lamp switch helper — keeps shelfLight + figureLight + emissive strip in sync.
  // Accepts 'shelfLight' (drives both point lights) as well as the classic lamp ids.
  function setLamp(id, on) {
    const level = on ? 1 : 0;
    if (id === 'shelfLight') {
      if (practicals.shelfLight) {
        practicals.shelfLight.intensity = lastShelfBaseIntensity * level;
      }
      if (practicals.figureLight) {
        practicals.figureLight.intensity = lastFigureBaseIntensity * level;
      }
      const em = ctx.emissives && ctx.emissives.shelfLight;
      if (em) {
        if (typeof em.setIntensity === 'function') {
          em.setIntensity(level);
        } else if (em.material && 'emissiveIntensity' in em.material) {
          em.material.emissiveIntensity = level;
        } else if ('intensity' in em) {
          em.intensity = level;
        }
      }
      return;
    }
    if (id === 'tvScreen') {
      if (practicals.tvScreen) {
        practicals.tvScreen.intensity = lastTvBaseIntensity * level;
      }
      return;
    }
    // Classic lamps are handled through applyState lampLevels; nothing extra needed here.
  }

  const tmpSunDir = new THREE.Vector3();

  /**
   * Apply interpolated lighting state & individual lamp toggle levels.
   * @param {object} s blended mood state
   * @param {number} lightMultiplier user slider (0.3..1.8, default 1.0)
   * @param {{ pendant: number, nightLamp: number, deskLamp: number, chestLamp: number, shelfLight?: number }} lampLevels
   * @returns {THREE.Vector3} normalized direction TOWARD the sun (for exterior sky shader)
   */
  function applyState(s, lightMultiplier = 1.0, lampLevels = null) {
    const mult = Math.max(0.2, Math.min(2.5, lightMultiplier));
    const qCfg = cfg.quality[currentQuality] || cfg.quality.high;
    const split = cfg.pendantSplit || { mainRatio: 0.84, dappleRatio: 0.16 };
    const lv = lampLevels || { pendant: 1, nightLamp: 1, deskLamp: 1, chestLamp: 1, shelfLight: 1 };

    // --- Sun position from elevation & azimuth ---
    const elevRad = THREE.MathUtils.degToRad(s.sunElevationDeg);
    const azimRad = THREE.MathUtils.degToRad(s.sunAzimuthDeg);
    const cosEl = Math.cos(elevRad);

    tmpSunDir.set(
      Math.sin(azimRad) * cosEl,
      Math.sin(elevRad),
      -Math.cos(azimRad) * cosEl
    ).normalize();

    sunLight.position.copy(roomTarget).addScaledVector(tmpSunDir, frustum.distance);
    kelvinToColor(THREE, s.sunKelvin, sunLight.color);
    const sunInt = s.sunIntensity * mult;
    sunLight.intensity = sunInt;
    sunLight.castShadow = sunInt > 0.02;
    applySunShadowRadius();

    // --- Window RectAreaLight (slightly brighter as blinds retract) ---
    const dropOpenBoost = 0.90 + 0.22 * (1.0 - blindDrop);
    kelvinToColor(THREE, s.windowKelvin, windowLight.color);
    windowLight.intensity = s.windowIntensity * dropOpenBoost * mult;

    // --- Hemisphere bounce ---
    kelvinToColor(THREE, s.hemiSkyKelvin, hemiLight.color);
    hemiLight.groundColor.copy(s.hemiGround);
    hemiLight.intensity = s.hemiIntensity * (0.65 + 0.35 * mult);

    // --- Hallway fill (smoothly attenuated to 0 when east door closes at 0 deg) ---
    const doorOpenFactor = Math.max(0, Math.min(1, doorAngle / 30));
    kelvinToColor(THREE, s.hallwayKelvin, hallwayLight.color);
    hallwayLight.intensity = s.hallwayIntensity * doorOpenFactor * mult;

    // --- Practical indoor fixtures (each scaled by its own 0..1 smooth switch level) ---
    const totalPendant = s.pendantIntensity * (lv.pendant ?? 0) * mult;
    const hasDapple = Boolean(practicals.pendantDapple && qCfg.pendantShadow);
    if (practicals.pendantMain) {
      practicals.pendantMain.intensity = hasDapple
        ? totalPendant * split.mainRatio
        : totalPendant;
    }
    if (practicals.pendantDapple) {
      const dInt = totalPendant * split.dappleRatio;
      practicals.pendantDapple.intensity = dInt;
      practicals.pendantDapple.castShadow = Boolean(qCfg.pendantShadow) && dInt > 0.04;
    }

    if (practicals.nightLamp) {
      practicals.nightLamp.intensity = s.nightLampIntensity * (lv.nightLamp ?? 0) * mult;
    }

    if (practicals.deskLamp) {
      practicals.deskLamp.intensity = s.deskLampIntensity * (lv.deskLamp ?? 0) * mult;
    }

    if (practicals.chestLamp) {
      const cInt = s.chestLampIntensity * (lv.chestLamp ?? 0) * mult;
      practicals.chestLamp.intensity = cInt;
      practicals.chestLamp.castShadow = Boolean(qCfg.chestLampShadow) && cInt > 0.03;
    }

    // V3: shelfLight + figureLight share the single 'shelfLight' toggle
    const shelfLevel = lv.shelfLight ?? 0;
    lastShelfBaseIntensity = (s.shelfLightIntensity ?? 0) * mult;
    lastFigureBaseIntensity = (s.figureLightIntensity ?? 0) * mult;
    if (practicals.shelfLight) {
      practicals.shelfLight.intensity = lastShelfBaseIntensity * shelfLevel;
    }
    if (practicals.figureLight) {
      practicals.figureLight.intensity = lastFigureBaseIntensity * shelfLevel;
    }

    // V3: tvScreen glow gated by gamingMode (only when rolling cart is pulled out)
    lastTvBaseIntensity = (s.tvScreenIntensity ?? 0) * mult;
    if (practicals.tvScreen) {
      practicals.tvScreen.intensity = lastTvBaseIntensity * gamingBlend;
    }

    return tmpSunDir;
  }

  function update(dt) {
    elapsedTime += dt;

    // Smoothly transition shadow penumbra radius when blindMount slides between flush and inset
    if (Math.abs(mountBlend - targetMountBlend) > 0.0005) {
      const step = dt / Math.max(0.05, cfg.mountTransitionDuration || 0.6);
      if (mountBlend < targetMountBlend) {
        mountBlend = Math.min(targetMountBlend, mountBlend + step);
      } else {
        mountBlend = Math.max(targetMountBlend, mountBlend - step);
      }
      applySunShadowRadius();
    }

    // V3: smooth gamingMode blend (0.9s matching the rolling cart slide)
    if (Math.abs(gamingBlend - targetGamingBlend) > 0.0005) {
      const gStep = dt / 0.9;
      if (gamingBlend < targetGamingBlend) {
        gamingBlend = Math.min(targetGamingBlend, gamingBlend + gStep);
      } else {
        gamingBlend = Math.max(targetGamingBlend, gamingBlend - gStep);
      }
    }

    // Subtle living shimmer on TV screen glow at dusk/night (only while gaming cart is out)
    if (practicals.tvScreen && lastTvBaseIntensity > 0.01 && gamingBlend > 0.001) {
      const shimmer = 1.0 + 0.045 * Math.sin(elapsedTime * 1.9) + 0.025 * Math.sin(elapsedTime * 4.3);
      practicals.tvScreen.intensity = lastTvBaseIntensity * gamingBlend * shimmer;
    } else if (practicals.tvScreen) {
      practicals.tvScreen.intensity = 0;
    }
  }

  function dispose() {
    clearPracticals();
    if (sunLight.shadow && sunLight.shadow.map) {
      sunLight.shadow.map.dispose();
    }
    scene.remove(root);
  }

  // V3: subscribe to gamingMode events if the context exposes an event bus
  if (ctx && typeof ctx.on === 'function') {
    ctx.on('gamingMode', (mode) => {
      setGamingMode(mode, false);
    });
  }

  setQuality(currentQuality);

  return {
    root,
    sunLight,
    windowLight,
    hemiLight,
    hallwayLight,
    practicals,
    bindAnchors,
    setQuality,
    setBlindMount,
    setBlindDrop,
    setDoorAngle,
    setGamingMode,
    setLamp,
    applyState,
    update,
    dispose,
  };
}
