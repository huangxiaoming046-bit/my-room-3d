// V3 Lighting, atmosphere, environment bounce, and post-processing coordinator.
// Exports createLighting(ctx) -> { setMood(name, instant), update(dt), render(dt), setSize(w, h), setQuality(q), refreshEnv(), dispose() }
// V3 additions: shelfLight (5th independent lamp switch) and gamingMode event
// (rolling cart + beanbag sofa 0.9s animation -> delayed environment recapture).

import { lightingConfig } from '../config/lighting.js';
import { lerpKelvin } from './colorTemp.js';
import { createExteriorSky } from './sky.js';
import { createEnvCapture } from './env.js';
import { createLightRig } from './lights.js';
import { createPostPipeline } from '../render/post.js';

const LAMP_IDS = ['pendant', 'nightLamp', 'deskLamp', 'chestLamp', 'shelfLight'];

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
    chestLampIntensity: preset.practical.chestLamp,
    tvScreenIntensity: preset.practical.tvScreen,
    shelfLightIntensity: preset.practical.shelfLight ?? 0.0,
    figureLightIntensity: preset.practical.figureLight ?? 0.0,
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
  dst.chestLampIntensity = src.chestLampIntensity;
  dst.tvScreenIntensity = src.tvScreenIntensity;
  dst.shelfLightIntensity = src.shelfLightIntensity;
  dst.figureLightIntensity = src.figureLightIntensity;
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
  out.chestLampIntensity = lerp(a.chestLampIntensity, b.chestLampIntensity, t);
  out.tvScreenIntensity = lerp(a.tvScreenIntensity, b.tvScreenIntensity, t);
  out.shelfLightIntensity = lerp(a.shelfLightIntensity, b.shelfLightIntensity, t);
  out.figureLightIntensity = lerp(a.figureLightIntensity, b.figureLightIntensity, t);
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

/**
 * Determine which switchable lamp (if any) owns a registered emissive entry.
 * V3: shelfLight (display-shelf LED strip) added.
 */
function resolveEmissiveLampId(entry) {
  const n = String(entry?.name || '').toLowerCase();
  if (!n) return null;
  if (n.includes('pendant') || n.includes('rattan')) return 'pendant';
  if (n.includes('nightlamp') || n.includes('night_lamp') || n.includes('mushroom')) return 'nightLamp';
  if (n.includes('desklamp') || n.includes('desk_lamp') || n.includes('lightbar') || n.includes('monitor_bar')) return 'deskLamp';
  if (n.includes('chestlamp') || n.includes('chest_lamp') || n.includes('chest_shade') || n.includes('chest_bulb')) return 'chestLamp';
  if (n.includes('shelflight') || n.includes('shelf_light') || n.includes('shelf_led') || n.includes('shelf_strip')) return 'shelfLight';
  return null;
}

/**
 * Compute the ON-state emissive intensity for a switchable lamp in a given mood,
 * falling back gracefully when manually turned ON during a mood whose authored level was 0.
 */
function getEmissiveOnValue(entry, moodName) {
  const authored = getEmissiveLevel(entry, moodName);
  if (authored > 0.01) return authored;
  const nightVal = getEmissiveLevel(entry, 'night');
  const base = nightVal > 0.01 ? nightVal : 1.0;
  return moodName === 'day' ? base * 0.55 : base * 0.65;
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

  // Individual lamp toggle animations (0..1 smooth fade over 0.4s, or 1.2s during mood transition)
  const lampAnim = {};
  const lampLevels = {};
  const initDefaults = cfg.moodLampDefaults[currentMood] || cfg.moodLampDefaults.day;
  if (ctx.state && !ctx.state.lamps) {
    ctx.state.lamps = { ...initDefaults };
  }
  for (const id of LAMP_IDS) {
    const initialOn = ctx.state?.lamps?.[id] ?? Boolean(initDefaults[id]);
    const val = initialOn ? 1 : 0;
    lampLevels[id] = val;
    lampAnim[id] = {
      from: val,
      to: val,
      elapsed: 1,
      duration: cfg.lampToggleDuration || 0.4,
      active: false,
    };
  }

  function setLampTargets(targetMap, durationSec, instant = false) {
    for (const id of LAMP_IDS) {
      if (targetMap[id] === undefined) continue;
      const toVal = targetMap[id] ? 1 : 0;
      if (ctx.state?.lamps) {
        ctx.state.lamps[id] = Boolean(targetMap[id]);
      }
      const anim = lampAnim[id];
      if (instant || durationSec <= 0.001) {
        lampLevels[id] = toVal;
        anim.from = toVal;
        anim.to = toVal;
        anim.elapsed = 1;
        anim.duration = 0.001;
        anim.active = false;
      } else {
        anim.from = lampLevels[id];
        anim.to = toVal;
        anim.elapsed = 0;
        anim.duration = durationSec;
        anim.active = Math.abs(anim.to - anim.from) > 0.0005;
      }
    }
  }

  // Snapshot non-switchable emissives at start of each mood transition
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

  function applyEmissives(moodT) {
    const mult = Math.max(0.3, Math.min(1.8, lightMultiplier));
    for (const item of ctx.emissives || []) {
      if (!item || !item.material) continue;
      const lampId = resolveEmissiveLampId(item);
      if (lampId) {
        const fromOn = getEmissiveOnValue(item, fromMood);
        const toOn = getEmissiveOnValue(item, targetMood);
        const onLevel = lerp(fromOn, toOn, moodT);
        item.material.emissiveIntensity = onLevel * (lampLevels[lampId] ?? 0) * mult;
      } else {
        const targetVal = getEmissiveLevel(item, targetMood) * mult;
        const startVal = emissiveStartValues.has(item)
          ? emissiveStartValues.get(item)
          : getEmissiveLevel(item, fromMood) * mult;
        item.material.emissiveIntensity = lerp(startVal, targetVal, moodT);
      }
    }
  }

  function currentMoodProgress() {
    return transitioning ? easeInOutCubic(Math.min(1, transTime / Math.max(0.001, transDuration))) : 1.0;
  }

  function applyCurrentSnapshot(emissiveT = 1.0) {
    renderer.toneMappingExposure = currentSnap.exposure;

    if ('environmentIntensity' in scene) {
      scene.environmentIntensity = currentSnap.envIntensity;
    }

    if (!scene.background || !scene.background.isColor) {
      scene.background = currentSnap.sceneBg.clone();
    } else {
      scene.background.copy(currentSnap.sceneBg);
    }

    const sunDir = rig.applyState(currentSnap, lightMultiplier, lampLevels);
    sky.apply(currentSnap.sky, sunDir);
    applyEmissives(emissiveT);
    post.setMoodParams(currentSnap.post);
  }

  function setMood(name, instant = false) {
    if (!moodSnapshots[name]) {
      console.warn(`[lighting] Unknown mood "${name}", expected day|dusk|night.`);
      return;
    }
    if (ctx.state) ctx.state.mood = name;

    // Reset lamps to the mood's default configuration (V2 §5.4)
    const defaults = cfg.moodLampDefaults[name] || cfg.moodLampDefaults.day;

    if (instant) {
      fromMood = name;
      currentMood = name;
      targetMood = name;
      transitioning = false;
      transTime = transDuration;
      copySnapshot(fromSnap, moodSnapshots[name]);
      copySnapshot(currentSnap, moodSnapshots[name]);
      setLampTargets(defaults, 0, true);
      captureEmissiveStarts();
      applyCurrentSnapshot(1.0);
      env.capture();
      return;
    }

    copySnapshot(fromSnap, currentSnap);
    captureEmissiveStarts();
    fromMood = currentMood;
    targetMood = name;
    transTime = 0;
    transDuration = cfg.transitionDuration || 1.2;
    transitioning = true;
    midCaptured = false;
    setLampTargets(defaults, transDuration, false);
  }

  function setQuality(q) {
    rig.setQuality(q);
    env.setQuality(q);
    post.setQuality(q);
    applyCurrentSnapshot(currentMoodProgress());
    env.scheduleCapture(0.05, false);
  }

  function setSize(w, h) {
    post.setSize(w, h);
  }

  function update(dt) {
    const safeDt = Math.min(Math.max(dt || 0, 0), 0.1);
    let dirty = false;

    if (transitioning) {
      transTime += safeDt;
      const rawT = Math.min(1, transTime / Math.max(0.001, transDuration));
      const easedT = easeInOutCubic(rawT);

      blendSnapshots(currentSnap, fromSnap, moodSnapshots[targetMood], easedT);
      dirty = true;

      const qCfg = cfg.quality[ctx.quality || 'high'] || cfg.quality.high;
      if (qCfg.envMidTransitionCapture && !midCaptured && rawT >= 0.5) {
        midCaptured = true;
        env.capture();
      }

      if (rawT >= 1) {
        transitioning = false;
        currentMood = targetMood;
        copySnapshot(currentSnap, moodSnapshots[targetMood]);
        env.capture();
      }
    }

    // Advance individual 0.4s lamp fades
    for (const id of LAMP_IDS) {
      const anim = lampAnim[id];
      if (!anim.active) continue;
      anim.elapsed += safeDt;
      const rawT = Math.min(1, anim.elapsed / Math.max(0.001, anim.duration));
      lampLevels[id] = lerp(anim.from, anim.to, easeInOutCubic(rawT));
      dirty = true;
      if (rawT >= 1) {
        lampLevels[id] = anim.to;
        anim.active = false;
      }
    }

    if (dirty) {
      applyCurrentSnapshot(currentMoodProgress());
    }

    sky.update(safeDt);
    rig.update(safeDt);
    env.update(safeDt);
  }

  function render(dt) {
    post.render(dt);
  }

  function refreshEnv() {
    env.scheduleCapture(0.03, false);
  }

  const debounceSec = cfg.envDebounceSec ?? 0.30;

  function setLamp(id, on, instant = false) {
    if (!LAMP_IDS.includes(id)) return;
    setLampTargets({ [id]: Boolean(on) }, cfg.lampToggleDuration || 0.4, Boolean(instant));
    applyCurrentSnapshot(currentMoodProgress());
    const delay = instant ? 0.04 : Math.max(debounceSec, (cfg.lampToggleDuration || 0.4) + 0.05);
    env.scheduleCapture(delay, true);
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
          applyCurrentSnapshot(currentMoodProgress());
          env.scheduleCapture(debounceSec, true);
        }
      })
    );

    unsubs.push(
      ctx.on('lampToggle', (payload) => {
        if (!payload || typeof payload.id !== 'string' || !LAMP_IDS.includes(payload.id)) return;
        setLamp(payload.id, Boolean(payload.on), Boolean(payload.instant));
      })
    );

    unsubs.push(
      ctx.on('blindMount', (mount) => {
        const m = typeof mount === 'string' ? mount : mount?.mount;
        if (m === 'flush' || m === 'inset') {
          const isInstant = Boolean(mount?.instant);
          rig.setBlindMount(m, isInstant);
          const delay = isInstant ? 0.05 : Math.max(debounceSec, (cfg.mountTransitionDuration || 0.6) + 0.05);
          env.scheduleCapture(delay, true);
        }
      })
    );

    unsubs.push(
      ctx.on('blindDrop', (payload) => {
        const drop = typeof payload === 'number' ? payload : payload?.drop;
        if (typeof drop === 'number' && Number.isFinite(drop)) {
          rig.setBlindDrop(drop);
          applyCurrentSnapshot(currentMoodProgress());
          const delay = payload && typeof payload === 'object' && payload.animate ? 0.85 : debounceSec;
          env.scheduleCapture(delay, true);
        }
      })
    );

    unsubs.push(
      ctx.on('doorAngle', (deg) => {
        const val = typeof deg === 'number' ? deg : deg?.angle;
        if (typeof val === 'number' && Number.isFinite(val)) {
          rig.setDoorAngle(val);
          applyCurrentSnapshot(currentMoodProgress());
          env.scheduleCapture(debounceSec, true);
        }
      })
    );

    unsubs.push(
      ctx.on('envUpdate', () => {
        rig.bindAnchors();
        applyCurrentSnapshot(currentMoodProgress());
        env.scheduleCapture(0.05, false);
      })
    );

    unsubs.push(
      ctx.on('wallScheme', () => {
        env.scheduleCapture(0.08, false);
      })
    );

    unsubs.push(
      ctx.on('materialOverride', () => {
        env.scheduleCapture(0.10, false);
      })
    );

    unsubs.push(
      ctx.on('blindTilt', () => {
        env.scheduleCapture(debounceSec, true);
      })
    );

    // V3: gamingMode toggles the rolling 27" cart + beanbag sofa (0.9s smoothstep).
    // Recapture environment bounce once the animation has settled.
    unsubs.push(
      ctx.on('gamingMode', () => {
        env.scheduleCapture(0.95, true);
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
    setLamp,
    update,
    render,
    setSize,
    setQuality,
    refreshEnv,
    dispose,
    _rig: rig,
    _sky: sky,
    _env: env,
    _post: post,
  };
}
