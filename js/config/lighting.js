// V3 Lighting, mood, shadow, environment, and post-processing configuration.
// All color temperatures are specified in Kelvin (K) and converted via colorTemp.js.
// V3 additions: shelfLight (3000K display-shelf wall-wash indirect strip) and
// figureLight (3800K Ra95 high-CRI neutral-warm showcase niche lamp).

export const lightingConfig = {
  transitionDuration: 1.2, // seconds for smooth mood transitions
  lampToggleDuration: 0.4, // seconds for individual lamp switch fade
  mountTransitionDuration: 0.6, // seconds matching blind flush <-> inset slide
  envDebounceSec: 0.30, // debounce for CubeCamera PMREM recapture on slider edits
  toneMapping: 'AgX',

  // Fallback room dimensions if ctx.config.room is not yet populated
  roomDefaults: {
    width: 2.77,
    depth: 4.35,
    height: 2.75,
    bayWindow: {
      xMin: 0.67,
      xMax: 2.08,
      yMin: 0.50,
      yMax: 2.35,
      zInner: 0.0,
      zOuter: -0.78,
    },
    door: {
      x: 2.77,
      zCenter: 2.54,
      yCenter: 1.05,
    },
  },

  // Quality tiers matching V2 spec §5.3, §7, §8
  quality: {
    high: {
      sunShadowSize: 4096,
      sunShadowBias: -0.00024,
      sunShadowNormalBias: 0.010,
      // Flush blinds sit close to bed -> crisper penumbra (~9mm); inset sits deeper -> softer (~17mm)
      sunShadowRadiusFlush: 1.15,
      sunShadowRadiusInset: 2.25,
      pendantShadow: true,
      pendantShadowSize: 512,
      pendantShadowBias: -0.0012,
      pendantShadowNormalBias: 0.016,
      pendantShadowRadius: 4.5,
      chestLampShadow: true,
      chestLampShadowSize: 512,
      chestLampShadowBias: -0.0012,
      chestLampShadowNormalBias: 0.016,
      chestLampShadowRadius: 3.5,
      envResolution: 128,
      envMidTransitionCapture: true,
      post: {
        enabled: true,
        gtao: true,
        gtaoSamples: 12,
        gtaoBlendIntensity: 0.42,
        bloom: true,
        vignette: true,
        msaaSamples: 4,
      },
    },
    medium: {
      sunShadowSize: 2048,
      sunShadowBias: -0.00038,
      sunShadowNormalBias: 0.015,
      sunShadowRadiusFlush: 1.35,
      sunShadowRadiusInset: 2.55,
      pendantShadow: false,
      pendantShadowSize: 0,
      pendantShadowBias: -0.0012,
      pendantShadowNormalBias: 0.018,
      pendantShadowRadius: 3.0,
      chestLampShadow: false,
      chestLampShadowSize: 0,
      chestLampShadowBias: -0.0012,
      chestLampShadowNormalBias: 0.018,
      chestLampShadowRadius: 2.5,
      envResolution: 128,
      envMidTransitionCapture: false,
      post: {
        enabled: true,
        gtao: false,
        gtaoSamples: 0,
        gtaoBlendIntensity: 0,
        bloom: true,
        vignette: true,
        msaaSamples: 2,
      },
    },
    low: {
      sunShadowSize: 1024,
      sunShadowBias: -0.00060,
      sunShadowNormalBias: 0.020,
      sunShadowRadiusFlush: 1.1,
      sunShadowRadiusInset: 1.9,
      pendantShadow: false,
      pendantShadowSize: 0,
      pendantShadowBias: -0.0012,
      pendantShadowNormalBias: 0.022,
      pendantShadowRadius: 2.0,
      chestLampShadow: false,
      chestLampShadowSize: 0,
      chestLampShadowBias: -0.0012,
      chestLampShadowNormalBias: 0.022,
      chestLampShadowRadius: 2.0,
      envResolution: 64,
      envMidTransitionCapture: false,
      post: {
        enabled: false,
        gtao: false,
        gtaoSamples: 0,
        gtaoBlendIntensity: 0,
        bloom: false,
        vignette: false,
        msaaSamples: 0,
      },
    },
  },

  // Shadow frustum tightly enclosing room (x: 0..2.77, y: 0..2.75, z: -0.80..4.35)
  // Covers south ceiling back-edge cleanly at 38 deg elevation (max y_cam ~3.25m < 3.6m)
  sunShadowFrustum: {
    left: -3.2,
    right: 3.6,
    top: 3.6,
    bottom: -3.0,
    near: 0.5,
    far: 14.0,
    distance: 7.0,
  },

  // Color temperature (Kelvin) presets for practical indoor fixtures
  practicalKelvin: {
    pendant: 2700,
    nightLamp: 2400,
    deskLamp: 3000,
    chestLamp: 2400,
    tvScreen: 6500,
    shelfLight: 3000,
    figureLight: 3800,
    hallwayDay: 5600,
    hallwayNight: 2800,
  },

  // Pendant light split: mostly smooth warm diffuse glow + subtle short-range ceiling dapple
  pendantSplit: {
    mainRatio: 0.84,
    dappleRatio: 0.16,
    dappleDistance: 2.35,
  },

  // Default lamp switch state per mood (V2 §5.4: switching mood resets lamps to mood defaults)
  // V3: shelfLight added (day false, dusk true, night true)
  moodLampDefaults: {
    day: { pendant: false, nightLamp: false, deskLamp: false, chestLamp: false, shelfLight: false },
    dusk: { pendant: true, nightLamp: false, deskLamp: false, chestLamp: true, shelfLight: true },
    night: { pendant: true, nightLamp: true, deskLamp: true, chestLamp: true, shelfLight: true },
  },

  // Three mood presets: day / dusk / night
  // Note: practical.{pendant, nightLamp, deskLamp, chestLamp, shelfLight, figureLight} are the ON
  // intensities for each mood; actual emitted intensity is multiplied by each lamp's smooth toggle
  // state (0..1). tvScreen is driven by gamingMode (rolling cart 27" display) rather than a toggle.
  moods: {
    day: {
      // Calibrated so large exposed upper cream walls above nageshi (y > 1.95) stay airy & textured without blowing out
      exposure: 1.03,
      envIntensity: 0.48,
      sceneBg: '#e4dfd5',
      sun: {
        kelvin: 5450,
        intensity: 6.7,
        // 38 deg elevation / +8 deg east: flush blinds at z=-0.028 project crisp parallel stripes
        // across the entire bed, duvet, and NW corner of vintage rug while keeping bay sill warm & textured
        elevationDeg: 38,
        azimuthDeg: 8,
      },
      windowLight: {
        kelvin: 6800,
        // Illuminates bay alcove as warm-bright light box behind flush blinds without washing out bed stripes
        intensity: 3.35,
      },
      hemi: {
        skyKelvin: 6500,
        groundHex: '#8d613b',
        intensity: 0.34,
      },
      practical: {
        // Default OFF in day; used if user manually toggles a lamp ON during daytime
        pendant: 3.2,
        nightLamp: 0.72,
        deskLamp: 2.8,
        chestLamp: 0.92,
        tvScreen: 0.0,
        // V3: display-shelf wall-wash strip & showcase niche lamp are OFF in daylight
        shelfLight: 0.0,
        figureLight: 0.0,
        hallway: 0.46,
        hallwayKelvin: 5600,
      },
      sky: {
        zenithHex: '#6ea8dc',
        horizonHex: '#f6f3eb',
        sunGlowHex: '#fff9ea',
        brightness: 2.30,
        haze: 0.36,
        treeTintHex: '#4f6948',
        bldgTintHex: '#bcb6aa',
        cityLights: 0.0,
        cloudOpacity: 0.32,
      },
      post: {
        bloomStrength: 0.12,
        bloomRadius: 0.52,
        bloomThreshold: 1.28,
        vignette: 0.09,
        saturation: 1.04,
      },
    },

    dusk: {
      exposure: 0.99,
      envIntensity: 0.44,
      sceneBg: '#2e272a',
      sun: {
        kelvin: 3400,
        intensity: 6.3,
        // V2 §5.3: azimuth +14 deg sweeps long golden-hour blind stripes directly across
        // the west-wall walnut ladder shelf, rug, floor, and desk
        elevationDeg: 11.5,
        azimuthDeg: 14,
      },
      windowLight: {
        kelvin: 4300,
        intensity: 1.9,
      },
      hemi: {
        skyKelvin: 4700,
        groundHex: '#7d4d27',
        intensity: 0.21,
      },
      practical: {
        // Default dusk: pendant + chestLamp + shelfLight ON; nightLamp/deskLamp ready if manually toggled ON
        pendant: 1.45,
        nightLamp: 0.65,
        deskLamp: 2.6,
        chestLamp: 0.92,
        tvScreen: 0.14,
        // V3: 3000K wall-wash strip (distance 2.6, decay 1.8) + 3800K Ra95 showcase niche lamp
        shelfLight: 1.15,
        figureLight: 0.95,
        hallway: 0.32,
        hallwayKelvin: 3300,
      },
      sky: {
        zenithHex: '#354370',
        horizonHex: '#f49042',
        sunGlowHex: '#ffc16e',
        brightness: 1.95,
        haze: 0.46,
        treeTintHex: '#2f2926',
        bldgTintHex: '#594a52',
        cityLights: 0.28,
        cloudOpacity: 0.42,
      },
      post: {
        bloomStrength: 0.14,
        bloomRadius: 0.56,
        bloomThreshold: 1.12,
        vignette: 0.15,
        saturation: 1.06,
      },
    },

    night: {
      exposure: 1.05,
      envIntensity: 0.40,
      sceneBg: '#131720',
      sun: {
        kelvin: 3200,
        intensity: 0.0,
        elevationDeg: 10,
        azimuthDeg: 14,
      },
      windowLight: {
        kelvin: 9500,
        intensity: 0.56,
      },
      hemi: {
        skyKelvin: 5400,
        groundHex: '#543820',
        intensity: 0.17,
      },
      practical: {
        // Balanced warm pools: center (pendant), east (nightLamp), south (deskLamp), west (chestLamp),
        // plus V3 display-shelf wall-wash strip and showcase niche lamp
        pendant: 5.8,
        nightLamp: 0.96,
        deskLamp: 5.0,
        // ~1.1x-1.25x of nightLamp (decay 2, distance 2.8): lifts west wall art & ladder shelf warmly
        chestLamp: 1.28,
        tvScreen: 0.55,
        // V3: 3000K indirect strip (distance 2.6, decay 1.8) washes the west wall & shelf contents
        shelfLight: 1.85,
        // V3: 3800K Ra95 niche lamp (distance 1.4, decay 1.6) makes the 3 figures pop crisply
        figureLight: 1.45,
        hallway: 0.56,
        hallwayKelvin: 2750,
      },
      sky: {
        zenithHex: '#0a1226',
        horizonHex: '#1d2d4f',
        sunGlowHex: '#263a66',
        brightness: 0.92,
        haze: 0.24,
        treeTintHex: '#090e1a',
        bldgTintHex: '#121b30',
        cityLights: 1.0,
        cloudOpacity: 0.16,
      },
      post: {
        bloomStrength: 0.14,
        bloomRadius: 0.56,
        bloomThreshold: 1.10,
        vignette: 0.20,
        saturation: 1.05,
      },
    },
  },

  // V3: per-fixture physical falloff parameters for the new indirect / showcase lights.
  // Consumed by the lighting rig when creating the PointLights / RectAreaLight proxies.
  practicalFalloff: {
    shelfLight: { distance: 2.6, decay: 1.8 },
    figureLight: { distance: 1.4, decay: 1.6 },
  },
};

export default lightingConfig;
