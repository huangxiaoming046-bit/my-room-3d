// Scene light rig:
// - Sun DirectionalLight (from north bay window treated as south-facing: -z, slightly east +x)
// - Window skylight RectAreaLight (with RectAreaLightUniformsLib.init())
// - Soft HemisphereLight bounce fill
// - Subtle hallway spill light outside the half-open east door
// - Practical night/dusk lights bound dynamically to ctx.anchors:
//   pendant (2700K split into smooth main PointLight + subtle short-range ceiling-dapple PointLight on high),
//   nightLamp (2400K soft bedside PointLight), deskLamp (3000K SpotLight),
//   shelfPuck_* (3000K SpotLights), tvScreen (6500K outward-facing SpotLight — zero self-reflection on screen).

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
  const sunLight = new THREE.DirectionalLight(0xfff5e4, 6.8);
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
  // X-rotation -0.18 tilts ~10 deg downward onto bed, rug, and floor.
  const windowLight = new THREE.RectAreaLight(0xeef6ff, 3.6, bayWidth, bayHeight);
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
  const hemiLight = new THREE.HemisphereLight(0xf3f7ff, 0x8d613b, 0.36);
  hemiLight.name = 'hemi_bounce';
  hemiLight.position.set(roomW * 0.5, 2.7, roomD * 0.5);
  root.add(hemiLight);

  // --- 4. Hallway ambient fill outside half-open east door ---
  const doorCfg = room.door || cfg.roomDefaults.door;
  const doorZ =
    doorCfg.z0 !== undefined && doorCfg.z1 !== undefined
      ? (doorCfg.z0 + doorCfg.z1) * 0.5
      : (doorCfg.zCenter ?? 2.54);
  const hallwayLight = new THREE.PointLight(0xfff1dc, 0.48, 5.5, 1.8);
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
    shelfPucks: [],
    tvScreen: null,
  };

  let currentQuality = ctx.quality || 'high';
  let elapsedTime = 0;
  let lastTvBaseIntensity = 0;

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
    practicals.shelfPucks = [];
    practicals.tvScreen = null;
  }

  function bindAnchors() {
    clearPracticals();
    const anchors = ctx.anchors || {};
    const qCfg = cfg.quality[currentQuality] || cfg.quality.high;
    const split = cfg.pendantSplit || { mainRatio: 0.84, dappleRatio: 0.16, dappleDistance: 2.35 };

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

    // 5a. Pendant (rattan woven chandelier, 2700K)
    // Split into:
    //  - pendantMain (84%, non-shadow-casting): smooth warm fill through open bottom & diffused weave
    //  - pendantDapple (16%, short-range shadow on high): gentle soft weave dapple kissing ceiling & upper walls
    if (anchors.pendant) {
      const pos = getAnchorWorldPosition(THREE, anchors.pendant);
      if (pos) {
        const mainLight = new THREE.PointLight(0xffb86c, 0, 9.5, 2.0);
        mainLight.name = 'practical_pendant_main';
        kelvinToColor(THREE, cfg.practicalKelvin.pendant, mainLight.color);
        // Slightly lower toward open bottom of double rattan shade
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

    // 5b. Bedside Mushroom Lamp (2400K soft amber PointLight)
    // Pull slightly inward from east wall and soften decay to prevent white hot-spot blowout on wall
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

    // 5c. Monitor Desk Lamp (3000K downward SpotLight)
    if (anchors.deskLamp) {
      const pos = getAnchorWorldPosition(THREE, anchors.deskLamp);
      if (pos) {
        const light = new THREE.SpotLight(0xffcb8a, 0, 4.2, Math.PI * 0.44, 0.85, 1.75);
        light.name = 'practical_deskLamp';
        kelvinToColor(THREE, cfg.practicalKelvin.deskLamp, light.color);
        light.position.copy(pos);
        // Aim down onto desk keyboard/mat area (slightly north of south wall desk)
        light.target.position.set(pos.x, 0.72, Math.max(3.6, pos.z - 0.16));
        light.castShadow = false;
        practicalGroup.add(light);
        practicalGroup.add(light.target);
        practicals.deskLamp = light;
      }
    }

    // 5d. Bookshelf Under-Shelf Puck Lights (shelfPuck_*)
    const puckKeys = Object.keys(anchors)
      .filter((k) => k.startsWith('shelfPuck_'))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    if (puckKeys.length > 0) {
      const maxPucks = qCfg.maxShelfPucks || 6;
      const step = puckKeys.length > maxPucks ? puckKeys.length / maxPucks : 1;
      const selectedKeys = [];
      for (let i = 0; i < Math.min(puckKeys.length, maxPucks); i++) {
        selectedKeys.push(puckKeys[Math.floor(i * step)]);
      }

      const compensation = puckKeys.length / selectedKeys.length;

      for (const key of selectedKeys) {
        const pos = getAnchorWorldPosition(THREE, anchors[key]);
        if (!pos) continue;
        const spot = new THREE.SpotLight(0xffcb8a, 0, 2.0, Math.PI * 0.38, 0.82, 1.9);
        spot.name = `practical_${key}`;
        kelvinToColor(THREE, cfg.practicalKelvin.shelfPuck, spot.color);
        spot.position.copy(pos);
        spot.target.position.set(Math.max(0.05, pos.x - 0.04), pos.y - 0.65, pos.z);
        spot.castShadow = false;
        spot.userData.weight = Math.min(1.6, Math.sqrt(compensation));
        practicalGroup.add(spot);
        practicalGroup.add(spot.target);
        practicals.shelfPucks.push(spot);
      }
    }

    // 5e. TV Screen Subtle Glow (6500K outward SpotLight facing +x into room)
    // Using an outward SpotLight right at screen face illuminates the bed/cabinet
    // while casting ZERO backwards glare/white-dot reflection onto the TV glass itself.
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
  }

  function setQuality(q) {
    currentQuality = q || 'high';
    const qCfg = cfg.quality[currentQuality] || cfg.quality.high;

    // Update sun shadow map size, bias & PCF soft radius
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
    sunLight.shadow.radius = qCfg.sunShadowRadius ?? 1.6;

    // Rebind practicals so pendant shadow & puck count match quality tier
    bindAnchors();
  }

  const tmpSunDir = new THREE.Vector3();

  /**
   * Apply interpolated lighting state.
   * @param {object} s blended mood state
   * @param {number} lightMultiplier user slider (0.3..1.8, default 1.0)
   * @returns {THREE.Vector3} normalized direction TOWARD the sun (for exterior sky shader)
   */
  function applyState(s, lightMultiplier = 1.0) {
    const mult = Math.max(0.2, Math.min(2.5, lightMultiplier));
    const qCfg = cfg.quality[currentQuality] || cfg.quality.high;
    const split = cfg.pendantSplit || { mainRatio: 0.84, dappleRatio: 0.16 };

    // --- Sun position from elevation & azimuth ---
    // Azimuth 0 = straight north (-z). Positive azimuth = slightly east (+x, -z).
    const elevRad = THREE.MathUtils.degToRad(s.sunElevationDeg);
    const azimRad = THREE.MathUtils.degToRad(s.sunAzimuthDeg);
    const cosEl = Math.cos(elevRad);

    // Direction FROM room center TOWARD sun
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

    // --- Window RectAreaLight ---
    kelvinToColor(THREE, s.windowKelvin, windowLight.color);
    windowLight.intensity = s.windowIntensity * mult;

    // --- Hemisphere bounce ---
    kelvinToColor(THREE, s.hemiSkyKelvin, hemiLight.color);
    hemiLight.groundColor.copy(s.hemiGround);
    hemiLight.intensity = s.hemiIntensity * (0.65 + 0.35 * mult);

    // --- Hallway fill ---
    kelvinToColor(THREE, s.hallwayKelvin, hallwayLight.color);
    hallwayLight.intensity = s.hallwayIntensity * mult;

    // --- Practical indoor fixtures ---
    const totalPendant = s.pendantIntensity * mult;
    const hasDapple = Boolean(practicals.pendantDapple && qCfg.pendantShadow);
    if (practicals.pendantMain) {
      practicals.pendantMain.intensity = hasDapple
        ? totalPendant * split.mainRatio
        : totalPendant;
    }
    if (practicals.pendantDapple) {
      const dInt = totalPendant * split.dappleRatio;
      practicals.pendantDapple.intensity = dInt;
      // Only pay 6-face cubemap shadow cost when pendant is actually lit & quality is high
      practicals.pendantDapple.castShadow = Boolean(qCfg.pendantShadow) && dInt > 0.05;
    }

    if (practicals.nightLamp) {
      practicals.nightLamp.intensity = s.nightLampIntensity * mult;
    }

    if (practicals.deskLamp) {
      practicals.deskLamp.intensity = s.deskLampIntensity * mult;
    }

    for (const puck of practicals.shelfPucks) {
      puck.intensity = s.shelfPuckIntensity * (puck.userData.weight || 1.0) * mult;
    }

    lastTvBaseIntensity = s.tvScreenIntensity * mult;
    if (practicals.tvScreen) {
      practicals.tvScreen.intensity = lastTvBaseIntensity;
    }

    return tmpSunDir;
  }

  function update(dt) {
    elapsedTime += dt;
    // Subtle living shimmer on TV screen glow at dusk/night
    if (practicals.tvScreen && lastTvBaseIntensity > 0.01) {
      const shimmer = 1.0 + 0.045 * Math.sin(elapsedTime * 1.9) + 0.025 * Math.sin(elapsedTime * 4.3);
      practicals.tvScreen.intensity = lastTvBaseIntensity * shimmer;
    }
  }

  function dispose() {
    clearPracticals();
    if (sunLight.shadow && sunLight.shadow.map) {
      sunLight.shadow.map.dispose();
    }
    scene.remove(root);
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
    applyState,
    update,
    dispose,
  };
}
