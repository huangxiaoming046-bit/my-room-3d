// Lighting, atmosphere, environment bounce, and post-processing coordinator.
// Exports createLighting(ctx) -> { setMood(name, instant), update(dt), render(dt), setSize(w, h), setQuality(q), refreshEnv(), dispose() }

import { lightingConfig } from '../config/lighting.js';
import { lerpKelvin } from './colorTemp.js';
import { createExteriorSky } from './sky.js';
import { createEnvCapture } from './env.js';
import { createLightRig } from './lights.js';
import { createPostPipeline } from '../render/post.js';

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function cloneMoodSnapshot(THREE, preset) {
  return {
    exposure: preset.exposure,
    envIntensity: preset.envIntensity,
    sceneBg: new THREE.Color(preset.sceneBg),
    sunKelvin: preset.sun.kelvin,
    sunIntensity: preset.sun.intensity,
    sunElevationDeg: preset.sun.elevationDeg,
    sunAzimuthDeg: preset.sun.azimuthDeg,
    windowKelvin: preset.windowLight.kelvin,
    windowIntensity: preset.windowLight.intensity,
    hemiSkyKelvin: preset.hemi.skyKelvin,
    hemiGround: new THREE.Color(preset.hemi.groundHex),
    hemiIntensity: preset.hemi.intensity,
    pendantIntensity: preset.practical.pendant,
    nightLampIntensity: preset.practical.nightLamp,
    deskLampIntensity: preset.practical.deskLamp,
    shelfPuckIntensity: preset.practical.shelfPuck,
    tvScreenIntensity: preset.practical.tvScreen,
    hallwayIntensity: preset.practical.hallway,
    hallwayKelvin: preset.practical.hallwayKelvin,
    sky: {
      zenith: new THREE.Color(preset.sky.zenithHex),
      horizon: new THREE.Color(preset.sky.horizonHex),
      sunGlow: new THREE.Color(preset.sky.sunGlowHex),
      treeTint: new THREE.Color(preset.sky.treeTintHex),
      bldgTint: new THREE.Color(preset.sky.bldgTintHex),
      brightness: preset.sky.brightness,
      haze: preset.sky.haze,
      cityLights: preset.sky.cityLights,
      cloudOpacity: preset.sky.cloudOpacity,
    },
    post: {
      bloomStrength: preset.post.bloomStrength,
      bloomRadius: preset.post.bloomRadius,
      bloomThreshold: preset.post.bloomThreshold,
      vignette: preset.post.vignette,
      saturation: preset.post.saturation,
    },
  };
}

function copySnapshot(dst, src) {
  dst.exposure = src.exposure;
  dst.envIntensity = src.envIntensity;
  dst.sceneBg.copy(src.sceneBg);
  dst.sunKelvin = src.sunKelvin;
  dst.sunIntensity = src.sunIntensity;
  dst.sunElevationDeg = src.sunElevationDeg;
  dst.sunAzimuthDeg = src.sunAzimuthDeg;
  dst.windowKelvin = src.windowKelvin;
  dst.windowIntensity = src.windowIntensity;
  dst.hemiSkyKelvin = src.hemiSkyKelvin;
  dst.hemiGround.copy(src.hemiGround);
  dst.hemiIntensity = src.hemiIntensity;
  dst.pendantIntensity = src.pendantIntensity;
  dst.nightLampIntensity = src.nightLampIntensity;
  dst.deskLampIntensity = src.deskLampIntensity;
  dst.shelfPuckIntensity = src.shelfPuckIntensity;
  dst.tvScreenIntensity = src.tvScreenIntensity;
  dst.hallwayIntensity = src.hallwayIntensity;
  dst.hallwayKelvin = src.hallwayKelvin;

  dst.sky.zenith.copy(src.sky.zenith);
  dst.sky.horizon.copy(src.sky.horizon);
  dst.sky.sunGlow.copy(src.sky.sunGlow);
  dst.sky.treeTint.copy(src.sky.treeTint);
  dst.sky.bldgTint.copy(src.sky.bldgTint);
  dst.sky.brightness = src.sky.brightness;
  dst.sky.haze = src.sky.haze;
  dst.sky.cityLights = src.sky.cityLights;
  dst.sky.cloudOpacity = src.sky.cloudOpacity;

  dst.post.bloomStrength = src.post.bloomStrength;
  dst.post.bloomRadius = src.post.bloomRadius;
  dst.post.bloomThreshold = src.post.bloomThreshold;
  dst.post.vignette = src.post.vignette;
  dst.post.saturation = src.post.saturation;
}

function blendSnapshots(out, a, b, t) {
  out.exposure = lerp(a.exposure, b.exposure, t);
  out.envIntensity = lerp(a.envIntensity, b.envIntensity, t);
  out.sceneBg.copy(a.sceneBg).lerp(b.sceneBg, t);

  out.sunKelvin = lerpKelvin(a.sunKelvin, b.sunKelvin, t);
  out.sunIntensity = lerp(a.sunIntensity, b.sunIntensity, t);
  out.sunElevationDeg = lerp(a.sunElevationDeg, b.sunElevationDeg, t);
  out.sunAzimuthDeg = lerp(a.sunAzimuthDeg, b.sunAzimuthDeg, t);

  out.windowKelvin = lerpKelvin(a.windowKelvin, b.windowKelvin, t);
  out.windowIntensity = lerp(a.windowIntensity, b.windowIntensity, t);

  out.hemiSkyKelvin = lerpKelvin(a.hemiSkyKelvin, b.hemiSkyKelvin, t);
  out.hemiGround.copy(a.hemiGround).lerp(b.hemiGround, t);
  out.hemiIntensity = lerp(a.hemiIntensity, b.hemiIntensity, t);

  out.pendantIntensity = lerp(a.pendantIntensity, b.pendantIntensity, t);
  out.nightLampIntensity = lerp(a.nightLampIntensity, b.nightLampIntensity, t);
  out.deskLampIntensity = lerp(a.deskLampIntensity, b.deskLampIntensity, t);
  out.shelfPuckIntensity = lerp(a.shelfPuckIntensity, b.shelfPuckIntensity, t);
  out.tvScreenIntensity = lerp(a.tvScreenIntensity, b.tvScreenIntensity, t);
  out.hallwayIntensity = lerp(a.hallwayIntensity, b.hallwayIntensity, t);
  out.hallwayKelvin = lerpKelvin(a.hallwayKelvin, b.hallwayKelvin, t);

  out.sky.zenith.copy(a.sky.zenith).lerp(b.sky.zenith, t);
  out.sky.horizon.copy(a.sky.horizon).lerp(b.sky.horizon, t);
  out.sky.sunGlow.copy(a.sky.sunGlow).lerp(b.sky.sunGlow, t);
  out.sky.treeTint.copy(a.sky.treeTint).lerp(b.sky.treeTint, t);
  out.sky.bldgTint.copy(a.sky.bldgTint).lerp(b.sky.bldgTint, t);
  out.sky.brightness = lerp(a.sky.brightness, b.sky.brightness, t);
  out.sky.haze = lerp(a.sky.haze, b.sky.haze, t);
  out.sky.cityLights = lerp(a.sky.cityLights, b.sky.cityLights, t);
  out.sky.cloudOpacity = lerp(a.sky.cloudOpacity, b.sky.cloudOpacity, t);

  out.post.bloomStrength = lerp(a.post.bloomStrength, b.post.bloomStrength, t);
  out.post.bloomRadius = lerp(a.post.bloomRadius, b.post.bloomRadius, t);
  out.post.bloomThreshold = lerp(a.post.bloomThreshold, b.post.bloomThreshold, t);
  out.post.vignette = lerp(a.post.vignette, b.post.vignette, t);
  out.post.saturation = lerp(a.post.saturation, b.post.saturation, t);
}

function getEmissiveLevel(entry, moodName) {
  if (!entry) return 0;
  if (entry.levels && entry.levels[moodName] !== undefined) {
    return entry.levels[moodName];
  }
  if (entry[moodName] !== undefined) {
    return entry[moodName];
  }
  return 0;
}

export function createLighting(ctx) {
  const { THREE, renderer, scene } = ctx;
  const cfg = ctx.config?.lighting?.moods ? ctx.config.lighting : lightingConfig;
  ctx.config.lighting = cfg;

  // Enforce physically accurate sRGB output + AgX tone mapping
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  if (THREE.AgXToneMapping !== undefined) {
    renderer.toneMapping = THREE.AgXToneMapping;
  } else if (THREE.NeutralToneMapping !== undefined) {
    renderer.toneMapping = THREE.NeutralToneMapping;
  } else {
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  // Subsystems
  const sky = createExteriorSky(ctx, cfg);
  const rig = createLightRig(ctx, cfg);
  const env = createEnvCapture(ctx, cfg);
  const post = createPostPipeline(ctx, cfg);

  // Pre-build snapshots for each mood
  const moodSnapshots = {
    day: cloneMoodSnapshot(THREE, cfg.moods.day),
    dusk: cloneMoodSnapshot(THREE, cfg.moods.dusk),
    night: cloneMoodSnapshot(THREE, cfg.moods.night),
  };

  let currentMood = cfg.moods[ctx.state?.mood] ? ctx.state.mood : 'day';
  let targetMood = currentMood;
  let fromMood = currentMood;

  const fromSnap = cloneMoodSnapshot(THREE, cfg.moods[currentMood]);
  const currentSnap = cloneMoodSnapshot(THREE, cfg.moods[currentMood]);

  let transTime = cfg.transitionDuration;
  let transDuration = cfg.transitionDuration;
  let transitioning = false;
  let midCaptured = false;

  let lightMultiplier = ctx.state?.lightIntensity ?? 1.0;

  // Snapshot emissives at start of each transition for smooth interpolation even when interrupted
  const emissiveStartValues = new WeakMap();

  function captureEmissiveStarts() {
    for (const item of ctx.emissives || []) {
      if (!item || !item.material) continue;
      const cur = typeof item.material.emissiveIntensity === 'number'
        ? item.material.emissiveIntensity
        : getEmissiveLevel(item, fromMood);
      emissiveStartValues.set(item, cur);
    }
  }

  function applyEmissives(t) {
    const mult = Math.max(0.3, Math.min(1.8, lightMultiplier));
    for (const item of ctx.emissives || []) {
      if (!item || !item.material) continue;
      const targetVal = getEmissiveLevel(item, targetMood) * mult;
      const startVal = emissiveStartValues.has(item)
        ? emissiveStartValues.get(item)
        : getEmissiveLevel(item, fromMood) * mult;
      item.material.emissiveIntensity = lerp(startVal, targetVal, t);
    }
  }

  function applyCurrentSnapshot(emissiveT = 1.0) {
    renderer.toneMappingExposure = currentSnap.exposure;

    // Update environment bounce intensity
    if ('environmentIntensity' in scene) {
      scene.environmentIntensity = currentSnap.envIntensity;
    }

    // Update cutaway background color cleanly
    if (!scene.background || !scene.background.isColor) {
      scene.background = currentSnap.sceneBg.clone();
    } else {
      scene.background.copy(currentSnap.sceneBg);
    }

    // Lights & sun direction
    const sunDir = rig.applyState(currentSnap, lightMultiplier);

    // Exterior window sky backdrop
    sky.apply(currentSnap.sky, sunDir);

    // Emissive lamp shades / screens
    applyEmissives(emissiveT);

    // Post-processing parameters
    post.setMoodParams(currentSnap.post);
  }

  function setMood(name, instant = false) {
    if (!moodSnapshots[name]) {
      console.warn(`[lighting] Unknown mood "${name}", expected day|dusk|night.`);
      return;
    }
    if (ctx.state) ctx.state.mood = name;

    if (instant) {
      fromMood = name;
      currentMood = name;
      targetMood = name;
      transitioning = false;
      transTime = transDuration;
      copySnapshot(fromSnap, moodSnapshots[name]);
      copySnapshot(currentSnap, moodSnapshots[name]);
      captureEmissiveStarts();
      applyCurrentSnapshot(1.0);
      env.capture();
      return;
    }

    // Smooth 1.2s transition from current visual state (handles mid-transition reversal cleanly)
    copySnapshot(fromSnap, currentSnap);
    captureEmissiveStarts();
    fromMood = currentMood;
    targetMood = name;
    transTime = 0;
    transDuration = cfg.transitionDuration || 1.2;
    transitioning = true;
    midCaptured = false;
  }

  function setQuality(q) {
    rig.setQuality(q);
    env.setQuality(q);
    post.setQuality(q);
    applyCurrentSnapshot(transitioning ? easeInOutCubic(Math.min(1, transTime / transDuration)) : 1.0);
    env.scheduleCapture(0.05);
  }

  function setSize(w, h) {
    post.setSize(w, h);
  }

  function update(dt) {
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.1);

    if (transitioning) {
      transTime += safeDt;
      const rawT = Math.min(1, transTime / Math.max(0.001, transDuration));
      const easedT = easeInOutCubic(rawT);

      blendSnapshots(currentSnap, fromSnap, moodSnapshots[targetMood], easedT);
      applyCurrentSnapshot(easedT);

      // Optional mid-transition environment bounce update on high quality
      const qCfg = cfg.quality[ctx.quality || 'high'] || cfg.quality.high;
      if (qCfg.envMidTransitionCapture && !midCaptured && rawT >= 0.5) {
        midCaptured = true;
        env.capture();
      }

      if (rawT >= 1) {
        transitioning = false;
        currentMood = targetMood;
        copySnapshot(currentSnap, moodSnapshots[targetMood]);
        applyCurrentSnapshot(1.0);
        env.capture();
      }
    }

    sky.update(safeDt);
    rig.update(safeDt);
    env.update(safeDt);
  }

  function render(dt) {
    post.render(dt);
  }

  function refreshEnv() {
    env.scheduleCapture(0.03);
  }

  // --- Wire ctx events ---
  const unsubs = [];
  if (typeof ctx.on === 'function') {
    unsubs.push(
      ctx.on('mood', (mood) => {
        if (typeof mood === 'string') {
          setMood(mood, false);
        } else if (mood && typeof mood.name === 'string') {
          setMood(mood.name, Boolean(mood.instant));
        }
      })
    );

    unsubs.push(
      ctx.on('lightIntensity', (val) => {
        if (typeof val === 'number' && !Number.isNaN(val)) {
          lightMultiplier = Math.max(0.3, Math.min(1.8, val));
          applyCurrentSnapshot(transitioning ? easeInOutCubic(Math.min(1, transTime / transDuration)) : 1.0);
          env.scheduleCapture(0.18);
        }
      })
    );

    unsubs.push(
      ctx.on('envUpdate', () => {
        // Also rebind anchors in case late-loaded furniture registered new anchors
        rig.bindAnchors();
        applyCurrentSnapshot(transitioning ? easeInOutCubic(Math.min(1, transTime / transDuration)) : 1.0);
        env.scheduleCapture(0.04);
      })
    );

    unsubs.push(
      ctx.on('wallScheme', () => {
        env.scheduleCapture(0.06);
      })
    );

    unsubs.push(
      ctx.on('materialOverride', () => {
        env.scheduleCapture(0.08);
      })
    );

    unsubs.push(
      ctx.on('blindTilt', () => {
        // Re-capture soft bounce slightly after blinds angle adjusts
        env.scheduleCapture(0.15);
      })
    );
  }

  // Apply initial mood immediately and capture initial room bounce map
  setMood(currentMood, true);

  function dispose() {
    for (const unsub of unsubs) {
      if (typeof unsub === 'function') unsub();
    }
    post.dispose();
    env.dispose();
    rig.dispose();
    sky.dispose();
  }

  return {
    setMood,
    update,
    render,
    setSize,
    setQuality,
    refreshEnv,
    dispose,
    // Expose internals for debugging / QA tuning
    _rig: rig,
    _sky: sky,
    _env: env,
    _post: post,
  };
}
