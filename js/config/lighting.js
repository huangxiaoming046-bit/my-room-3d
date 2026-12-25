// Lighting, mood, shadow, environment, and post-processing configuration.
// All color temperatures are specified in Kelvin (K) and converted via colorTemp.js.

export const lightingConfig = {
  transitionDuration: 1.2, // seconds for smooth mood transitions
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

  // Quality tiers matching spec Section 3 & 5.6
  quality: {
    high: {
      sunShadowSize: 4096,
      sunShadowBias: -0.00028,
      sunShadowNormalBias: 0.011,
      sunShadowRadius: 1.6,
      pendantShadow: true,
      // Softened short-range ceiling dapple shadow map (no harsh wall polka-dots)
      pendantShadowSize: 512,
      pendantShadowBias: -0.0012,
      pendantShadowNormalBias: 0.016,
      pendantShadowRadius: 4.5,
      envResolution: 128,
      envMidTransitionCapture: true,
      maxShelfPucks: 8,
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
      sunShadowBias: -0.00042,
      sunShadowNormalBias: 0.016,
      sunShadowRadius: 1.8,
      pendantShadow: false,
      pendantShadowSize: 0,
      pendantShadowBias: -0.0012,
      pendantShadowNormalBias: 0.018,
      pendantShadowRadius: 3.0,
      envResolution: 128,
      envMidTransitionCapture: false,
      maxShelfPucks: 4,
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
      sunShadowBias: -0.00065,
      sunShadowNormalBias: 0.022,
      sunShadowRadius: 1.5,
      pendantShadow: false,
      pendantShadowSize: 0,
      pendantShadowBias: -0.0012,
      pendantShadowNormalBias: 0.022,
      pendantShadowRadius: 2.0,
      envResolution: 64,
      envMidTransitionCapture: false,
      maxShelfPucks: 2,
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
    shelfPuck: 3000,
    tvScreen: 6500,
    hallwayDay: 5600,
    hallwayNight: 2800,
  },

  // Pendant light split: mostly smooth warm diffuse glow + subtle short-range ceiling dapple
  pendantSplit: {
    mainRatio: 0.84,
    dappleRatio: 0.16,
    dappleDistance: 2.35,
  },

  // Three mood presets: day / dusk / night
  moods: {
    day: {
      exposure: 1.08,
      envIntensity: 0.52,
      sceneBg: '#e4dfd5',
      sun: {
        kelvin: 5450,
        intensity: 7.2,
        // Window is treated as south-facing: sun enters from -z, gently east (+8 deg).
        // 38 deg elevation against 22.8 deg default blind slats gives ~42/58 crisp Venetian stripes
        // right across the entire bed, olive duvet, and vintage rug (matching 6234...png).
        elevationDeg: 38,
        azimuthDeg: 8,
      },
      windowLight: {
        kelvin: 6800,
        // Balanced against direct sun so blind stripes pop crisply on the bed without washing out
        intensity: 3.6,
      },
      hemi: {
        skyKelvin: 6600,
        groundHex: '#8d613b',
        intensity: 0.36,
      },
      practical: {
        pendant: 0.0,
        nightLamp: 0.0,
        deskLamp: 0.0,
        shelfPuck: 0.0,
        tvScreen: 0.0,
        hallway: 0.48,
        hallwayKelvin: 5600,
      },
      sky: {
        zenithHex: '#6ea8dc',
        horizonHex: '#f6f3eb',
        sunGlowHex: '#fff9ea',
        brightness: 2.4,
        haze: 0.36,
        treeTintHex: '#4f6948',
        bldgTintHex: '#bcb6aa',
        cityLights: 0.0,
        cloudOpacity: 0.32,
      },
      post: {
        bloomStrength: 0.13,
        bloomRadius: 0.55,
        bloomThreshold: 1.22,
        vignette: 0.09,
        saturation: 1.04,
      },
    },

    dusk: {
      exposure: 1.00,
      envIntensity: 0.46,
      sceneBg: '#2e272a',
      sun: {
        kelvin: 3400,
        intensity: 6.4,
        // Low 11.5 deg golden-hour sun gives crisp contrast against 22.8 deg slats and drags
        // long warm amber stripes across bed, rug, floor, and desk.
        elevationDeg: 11.5,
        azimuthDeg: 9,
      },
      windowLight: {
        kelvin: 4300,
        intensity: 1.95,
      },
      hemi: {
        skyKelvin: 4700,
        groundHex: '#7d4d27',
        intensity: 0.21,
      },
      practical: {
        pendant: 1.35,
        nightLamp: 0.36,
        deskLamp: 1.5,
        shelfPuck: 0.72,
        tvScreen: 0.16,
        hallway: 0.32,
        hallwayKelvin: 3300,
      },
      sky: {
        zenithHex: '#354370',
        horizonHex: '#f49042',
        sunGlowHex: '#ffc16e',
        brightness: 2.0,
        haze: 0.46,
        treeTintHex: '#2f2926',
        bldgTintHex: '#594a52',
        cityLights: 0.28,
        cloudOpacity: 0.42,
      },
      post: {
        bloomStrength: 0.15,
        bloomRadius: 0.58,
        bloomThreshold: 1.08,
        vignette: 0.15,
        saturation: 1.06,
      },
    },

    night: {
      exposure: 1.06,
      envIntensity: 0.42,
      sceneBg: '#131720',
      sun: {
        kelvin: 3200,
        intensity: 0.0,
        elevationDeg: 10,
        azimuthDeg: 10,
      },
      windowLight: {
        kelvin: 9500,
        intensity: 0.58,
      },
      hemi: {
        skyKelvin: 5400,
        groundHex: '#52361f',
        intensity: 0.16,
      },
      practical: {
        pendant: 6.0,
        // Gentle warm bedside pool — never blows out east wall into a white blob
        nightLamp: 0.92,
        // Strong cozy desk work pool matching reference 2/3
        deskLamp: 5.0,
        shelfPuck: 2.25,
        tvScreen: 0.65,
        hallway: 0.58,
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
        bloomStrength: 0.15,
        bloomRadius: 0.58,
        bloomThreshold: 1.08,
        vignette: 0.20,
        saturation: 1.05,
      },
    },
  },
};

export default lightingConfig;
