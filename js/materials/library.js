/**
 * Material Library for 「我的房间」 (Design Plan §5.5).
 *
 * Covers all 32 canonical material keys using calibrated MeshPhysicalMaterial +
 * procedural sRGB color, linear roughness, and linear Sobel normal maps:
 *   - Cloth & rug: soft velvety `sheen` + reduced `specularIntensity` (no gray Fresnel veil)
 *   - Oiled wood: multi-hue grain + vessel pores + subtle hand-waxed `clearcoat`
 *   - Lacquer & saddle leather: subtle `clearcoat`
 *   - Chrome: `metalness: 1.0, roughness: 0.15` + micro-brushed anisotropy
 *   - Clear & fluted glass: semi-transparent + crisp environment/clearcoat reflection (NO `transmission`)
 *   - Openwork rattan & pegboard: RGBA `alphaTest` + `DoubleSide` shadow casting
 *
 * Listens to `ctx` `'wallScheme'` ('A'|'B'|'C') and `'materialOverride'`
 * (`{ group: 'bedding'|'cabinet', optionId }`) events, updating shared materials
 * in-place and triggering `ctx.requestEnvUpdate()`.
 */

import * as THREE_NS from 'three';
import { PALETTE, WALL_SCHEMES, MATERIAL_OVERRIDES } from '../config/palette.js';
import { createTextureFactory } from './textures.js';

export const MATERIAL_KEYS = Object.freeze([
  'wall_paint',
  'wall_lower',
  'ceiling',
  'trim_teak',
  'floor_teak',
  'wood_golden_teak',
  'wood_teak_brown',
  'wood_honey',
  'wood_oak_natural',
  'wood_aged_cedar',
  'lacquer_offwhite',
  'washi_paper',
  'paper_kraft',
  'glass_fluted',
  'glass_clear',
  'fabric_linen_oat',
  'fabric_olive',
  'fabric_stripe_olive',
  'fabric_stripe_cream',
  'fabric_navy',
  'fabric_honey',
  'fabric_indigo',
  'leather_tan',
  'leather_cognac',
  'rattan_weave',
  'cork',
  'metal_chrome',
  'metal_black',
  'metal_brass',
  'pegboard_offwhite',
  'plastic_white',
  'ceramic_white',
  'ceramic_amber',
  'rug_vintage',
  'screen_black',
  'plant_leaf',
  'soil',
  'book_cover',
  'blind_slat',
]);

function applyMaps(mat, maps) {
  mat.map = maps.map || null;
  mat.roughnessMap = maps.roughnessMap || null;
  mat.normalMap = maps.normalMap || null;
  mat.needsUpdate = true;
}

function normalizeOverrideId(group, rawId) {
  const id = String(rawId || '').trim().toLowerCase();
  if (group === 'cabinet') {
    if (id === 'goldenteak' || id === 'golden_teak' || id === 'golden-teak') return 'golden_teak';
    if (id === 'teak' || id === 'teak_color') return 'teak';
    if (id === 'honey' || id === 'wood_honey') return 'honey';
    return 'golden_teak';
  }
  if (group === 'bedding') {
    if (id === 'oat' || id === 'oatmeal' || id === 'linen') return 'oat';
    if (id === 'navy' || id === 'blue' || id === 'deep_sea_blue') return 'navy';
    return 'olive';
  }
  return id;
}

/**
 * Creates the material library.
 * Accepts either `createMaterialLibrary(ctx)` or `createMaterialLibrary(THREE, renderer, palette, quality, isMobile)`.
 */
export function createMaterialLibrary(arg0, arg1, arg2, arg3, arg4) {
  const isCtx = Boolean(arg0 && (arg0.THREE || arg0.scene || typeof arg0.on === 'function'));
  const ctx = isCtx ? arg0 : null;

  const THREE = (isCtx ? ctx.THREE : arg0) || THREE_NS;
  const renderer = isCtx ? ctx.renderer : arg1;
  const palette = (isCtx ? ctx.config?.palette : arg2) || PALETTE;
  const quality = (isCtx ? ctx.quality : arg3) || 'high';
  const isMobile = Boolean(isCtx ? ctx.isMobile : arg4);

  if (ctx && !ctx.config.palette) {
    ctx.config.palette = palette;
  }

  const rc = palette.room || PALETTE.room;
  const schemes = palette.wallSchemes || WALL_SCHEMES;
  const overrideDefs = palette.overrides || MATERIAL_OVERRIDES;

  const texFactory = createTextureFactory({ THREE, renderer, quality, isMobile });
  const materials = new Map();
  const missingWarned = new Set();

  let currentScheme = String(ctx?.state?.wallScheme || 'A').toUpperCase();
  if (!schemes[currentScheme]) currentScheme = 'A';

  const currentOverrides = {
    bedding: overrideDefs.bedding?.default || 'olive',
    cabinet: overrideDefs.cabinet?.default || 'golden_teak',
  };

  function makePhysical(maps, params) {
    return new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: maps.map,
      roughnessMap: maps.roughnessMap,
      normalMap: maps.normalMap,
      roughness: 1.0, // Direct physical roughness encoded in roughnessMap
      metalness: 0.0,
      ...params,
    });
  }

  function nScale(s) {
    return new THREE.Vector2(s, s);
  }

  // -------------------------------------------------------------------------
  // Architectural Shell Materials (dynamically updated by setWallScheme)
  // -------------------------------------------------------------------------
  const initSchemeCfg = schemes[currentScheme] || schemes.A;

  const wallPaintMat = makePhysical(
    texFactory.getMattePaint(initSchemeCfg.wallColor, { aged: currentScheme === 'B' }),
    {
      name: 'wall_paint',
      normalScale: nScale(0.26),
      specularIntensity: 0.30,
      envMapIntensity: 0.68,
    }
  );
  materials.set('wall_paint', wallPaintMat);

  const wallLowerMat = makePhysical(
    initSchemeCfg.wallLowerMode === 'wainscot'
      ? texFactory.getWainscotWood(initSchemeCfg.wallLowerColor)
      : texFactory.getMattePaint(initSchemeCfg.wallLowerColor, { aged: currentScheme === 'B' }),
    {
      name: 'wall_lower',
      normalScale: nScale(initSchemeCfg.wallLowerMode === 'wainscot' ? 0.72 : 0.26),
      specularIntensity: initSchemeCfg.wallLowerMode === 'wainscot' ? 0.68 : 0.30,
      clearcoat: initSchemeCfg.wallLowerMode === 'wainscot' ? 0.08 : 0.0,
      clearcoatRoughness: 0.54,
      envMapIntensity: 0.80,
    }
  );
  materials.set('wall_lower', wallLowerMat);

  const ceilingMat = makePhysical(
    initSchemeCfg.ceilingMode === 'wood'
      ? texFactory.getTeakWood(initSchemeCfg.ceilingColor, { seed: 101, contrast: 0.95, poreContrast: 0.95 })
      : texFactory.getMattePaint(initSchemeCfg.ceilingColor, { aged: false }),
    {
      name: 'ceiling',
      normalScale: nScale(initSchemeCfg.ceilingMode === 'wood' ? 0.45 : 0.22),
      specularIntensity: initSchemeCfg.ceilingMode === 'wood' ? 0.62 : 0.28,
      clearcoat: initSchemeCfg.ceilingMode === 'wood' ? 0.06 : 0.0,
      clearcoatRoughness: 0.56,
      envMapIntensity: 0.68,
    }
  );
  materials.set('ceiling', ceilingMat);

  materials.set(
    'trim_teak',
    makePhysical(
      texFactory.getTeakWood(rc.trimTeakBrown, { seed: 307, contrast: 1.05, poreContrast: 1.2 }),
      {
        name: 'trim_teak',
        normalScale: nScale(0.48),
        specularIntensity: 0.66,
        clearcoat: 0.08,
        clearcoatRoughness: 0.52,
        envMapIntensity: 0.82,
      }
    )
  );

  materials.set(
    'floor_teak',
    makePhysical(texFactory.getFloorPlanks(rc.floorTeak), {
      name: 'floor_teak',
      normalScale: nScale(0.30),
      specularIntensity: 0.62,
      clearcoat: 0.16,
      clearcoatRoughness: 0.42,
      envMapIntensity: 0.85,
    })
  );

  // -------------------------------------------------------------------------
  // Furniture & Casework Woods (V2 5-tier wood hierarchy; wood_golden_teak = aged fine finish)
  // -------------------------------------------------------------------------
  const cabinetWoodOpts = {
    seed: 101,
    contrast: 0.58,      // V2 §4.3: 纹理对比 ×0.6
    poreContrast: 0.95,
    desaturate: 0.085,   // V2 §4.3: 整体去橙降饱和 ~8%
    repeat: [1 / 0.42, 1 / 0.23], // V2 §4.3: 纹理间距变细，旧漆面质感
  };

  const cabinetMat = makePhysical(
    texFactory.getTeakWood(rc.cabinetGoldenTeak, cabinetWoodOpts),
    {
      name: 'wood_golden_teak',
      normalScale: nScale(0.34),
      specularIntensity: 0.62,
      clearcoat: 0.11,
      clearcoatRoughness: 0.48,
      envMapIntensity: 0.82,
    }
  );
  materials.set('wood_golden_teak', cabinetMat);

  materials.set(
    'wood_teak_brown',
    makePhysical(
      texFactory.getTeakWood(rc.trimTeakBrown, { seed: 307, contrast: 1.08, poreContrast: 1.2 }),
      {
        name: 'wood_teak_brown',
        normalScale: nScale(0.52),
        specularIntensity: 0.66,
        clearcoat: 0.10,
        clearcoatRoughness: 0.48,
        envMapIntensity: 0.84,
      }
    )
  );

  materials.set(
    'wood_honey',
    makePhysical(
      texFactory.getTeakWood(rc.woodHoney, { seed: 101, contrast: 0.92, poreContrast: 0.95 }),
      {
        name: 'wood_honey',
        normalScale: nScale(0.45),
        specularIntensity: 0.68,
        clearcoat: 0.08,
        clearcoatRoughness: 0.52,
        envMapIntensity: 0.85,
      }
    )
  );

  const blindSlatMat = makePhysical(
    texFactory.getTeakWood(initSchemeCfg.blindColor, {
      seed: 101,
      contrast: 0.55,
      poreContrast: 0.95,
      repeat: [1 / 0.64, 1 / 0.44],
    }),
    {
      name: 'blind_slat',
      side: THREE.DoubleSide,
      normalScale: nScale(0.30),
      specularIntensity: 0.58,
      clearcoat: 0.08,
      clearcoatRoughness: 0.46,
      envMapIntensity: 0.80,
    }
  );
  materials.set('blind_slat', blindSlatMat);

  // -------------------------------------------------------------------------
  // Lacquer, Washi Paper, Glass
  // -------------------------------------------------------------------------
  materials.set(
    'lacquer_offwhite',
    makePhysical(texFactory.getSatinSurface(rc.lacquerOffwhite, { baseRough: 0.38, grainAmp: 0.04, normalAmp: 0.3 }), {
      name: 'lacquer_offwhite',
      normalScale: nScale(0.20),
      specularIntensity: 0.65,
      clearcoat: 0.18,
      clearcoatRoughness: 0.34,
      envMapIntensity: 0.85,
    })
  );

  materials.set(
    'washi_paper',
    makePhysical(texFactory.getWashiPaper(rc.washi), {
      name: 'washi_paper',
      normalScale: nScale(0.42),
      specularIntensity: 0.26,
      sheen: 0.28,
      sheenRoughness: 0.82,
      sheenColor: new THREE.Color('#FAF5EA'),
      envMapIntensity: 0.70,
    })
  );

  // Fluted & Clear Glass: dark zero-fog base + low opacity + crisp specular/clearcoat reflection (NO transmission)
  materials.set(
    'glass_fluted',
    makePhysical(texFactory.getFlutedGlass(rc.glassFluted), {
      name: 'glass_fluted',
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      side: THREE.DoubleSide,
      metalness: 0.10,
      ior: 1.58,
      reflectivity: 1.0,
      specularIntensity: 1.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.07,
      normalScale: nScale(1.65),
      envMapIntensity: 1.85,
    })
  );

  materials.set(
    'glass_clear',
    makePhysical(texFactory.getClearGlass(rc.glassClear), {
      name: 'glass_clear',
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
      metalness: 0.06,
      ior: 1.54,
      reflectivity: 0.95,
      specularIntensity: 1.2,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      normalScale: nScale(0.14),
      envMapIntensity: 1.75,
    })
  );

  // -------------------------------------------------------------------------
  // Woven Fabrics & Bedding (sheen enabled; olive & stripe_olive respond to 'bedding')
  // -------------------------------------------------------------------------
  const initBedOpt = overrideDefs.bedding?.byId?.[currentOverrides.bedding] || {
    color: rc.olive,
    stripePrimary: rc.olive,
    stripeSecondary: rc.stripeCream,
    sheenColor: '#B5BC92',
  };

  materials.set(
    'fabric_linen_oat',
    makePhysical(texFactory.getLinenFabric(rc.oat, { contrast: 1.0 }), {
      name: 'fabric_linen_oat',
      normalScale: nScale(0.55),
      ior: 1.22,
      specularIntensity: 0.12,
      sheen: 0.42,
      sheenRoughness: 0.76,
      sheenColor: new THREE.Color('#EFE6D5'),
      envMapIntensity: 0.62,
    })
  );

  const fabricOliveMat = makePhysical(texFactory.getLinenFabric(initBedOpt.color, { contrast: 1.05 }), {
    name: 'fabric_olive',
    side: THREE.DoubleSide,
    normalScale: nScale(0.58),
    ior: 1.20,
    specularIntensity: 0.10,
    sheen: 0.42,
    sheenRoughness: 0.76,
    sheenColor: new THREE.Color(initBedOpt.sheenColor),
    envMapIntensity: 0.58,
  });
  materials.set('fabric_olive', fabricOliveMat);

  const fabricStripeOliveMat = makePhysical(
    texFactory.getStripedFabric(initBedOpt.stripePrimary, initBedOpt.stripeSecondary, { mode: 'even' }),
    {
      name: 'fabric_stripe_olive',
      normalScale: nScale(0.50),
      ior: 1.22,
      specularIntensity: 0.12,
      sheen: 0.40,
      sheenRoughness: 0.76,
      sheenColor: new THREE.Color('#E6DFCF'),
      envMapIntensity: 0.62,
    }
  );
  materials.set('fabric_stripe_olive', fabricStripeOliveMat);

  materials.set(
    'fabric_stripe_cream',
    makePhysical(texFactory.getStripedFabric('#4E533E', '#EFE8D8', { mode: 'ticking' }), {
      name: 'fabric_stripe_cream',
      side: THREE.DoubleSide,
      normalScale: nScale(0.56),
      ior: 1.22,
      specularIntensity: 0.12,
      sheen: 0.44,
      sheenRoughness: 0.76,
      sheenColor: new THREE.Color('#F5EFE0'),
      envMapIntensity: 0.64,
    })
  );

  materials.set(
    'fabric_navy',
    makePhysical(texFactory.getLinenFabric(rc.navy, { contrast: 0.85 }), {
      name: 'fabric_navy',
      normalScale: nScale(0.55),
      ior: 1.16,
      specularIntensity: 0.06,
      sheen: 0.20,
      sheenRoughness: 0.82,
      sheenColor: new THREE.Color('#1E2C50'),
      envMapIntensity: 0.30,
    })
  );

  materials.set(
    'fabric_honey',
    makePhysical(texFactory.getLinenFabric(rc.honey, { contrast: 0.95 }), {
      name: 'fabric_honey',
      normalScale: nScale(0.55),
      ior: 1.20,
      specularIntensity: 0.10,
      sheen: 0.40,
      sheenRoughness: 0.76,
      sheenColor: new THREE.Color('#E2B06D'),
      envMapIntensity: 0.56,
    })
  );

  // -------------------------------------------------------------------------
  // Leather, Openwork Rattan, Cork, Metals, Pegboard
  // -------------------------------------------------------------------------
  materials.set(
    'leather_tan',
    makePhysical(texFactory.getLeatherGrain(rc.leatherTan), {
      name: 'leather_tan',
      normalScale: nScale(0.52),
      specularIntensity: 0.64,
      clearcoat: 0.15,
      clearcoatRoughness: 0.45,
      sheen: 0.16,
      sheenRoughness: 0.76,
      sheenColor: new THREE.Color('#C8996E'),
      envMapIntensity: 0.85,
    })
  );

  materials.set(
    'rattan_weave',
    makePhysical(texFactory.getRattanWeave(rc.rattan), {
      name: 'rattan_weave',
      alphaTest: 0.45,
      transparent: false,
      side: THREE.DoubleSide,
      shadowSide: THREE.DoubleSide,
      normalScale: nScale(0.85),
      specularIntensity: 0.45,
      sheen: 0.22,
      sheenRoughness: 0.78,
      sheenColor: new THREE.Color('#DEC094'),
      envMapIntensity: 0.78,
    })
  );

  materials.set(
    'cork',
    makePhysical(texFactory.getCork(rc.cork), {
      name: 'cork',
      normalScale: nScale(0.68),
      specularIntensity: 0.28,
      envMapIntensity: 0.70,
    })
  );

  // Chrome: metalness = 1.0, roughness = 0.15 (modulated by normalized micro-brush roughnessMap)
  materials.set(
    'metal_chrome',
    makePhysical(texFactory.getBrushedMetal(rc.chrome, { isChrome: true }), {
      name: 'metal_chrome',
      metalness: 1.0,
      roughness: 0.15,
      normalScale: nScale(0.10),
      envMapIntensity: 1.18,
    })
  );

  materials.set(
    'metal_black',
    makePhysical(texFactory.getBrushedMetal(rc.blackIron, { isChrome: false }), {
      name: 'metal_black',
      metalness: 0.72,
      roughness: 1.0,
      normalScale: nScale(0.24),
      envMapIntensity: 0.86,
    })
  );

  materials.set(
    'pegboard_offwhite',
    makePhysical(texFactory.getPegboard(rc.lacquerOffwhite), {
      name: 'pegboard_offwhite',
      alphaTest: 0.45,
      transparent: false,
      side: THREE.DoubleSide,
      shadowSide: THREE.DoubleSide,
      normalScale: nScale(0.75),
      specularIntensity: 0.60,
      clearcoat: 0.14,
      clearcoatRoughness: 0.36,
      envMapIntensity: 0.82,
    })
  );

  // -------------------------------------------------------------------------
  // Plastic, Ceramic, Vintage Rug, Display Screen, Plants, Soil, Book Cover
  // -------------------------------------------------------------------------
  materials.set(
    'plastic_white',
    makePhysical(texFactory.getSatinSurface(rc.plasticWhite, { baseRough: 0.46, grainAmp: 0.05, normalAmp: 0.35 }), {
      name: 'plastic_white',
      normalScale: nScale(0.20),
      specularIntensity: 0.54,
      clearcoat: 0.07,
      clearcoatRoughness: 0.48,
      envMapIntensity: 0.80,
    })
  );

  materials.set(
    'ceramic_white',
    makePhysical(texFactory.getCeramicStoneware(rc.ceramicWhite), {
      name: 'ceramic_white',
      normalScale: nScale(0.32),
      specularIntensity: 0.78,
      clearcoat: 0.32,
      clearcoatRoughness: 0.24,
      envMapIntensity: 0.90,
    })
  );

  materials.set(
    'rug_vintage',
    makePhysical(texFactory.getPersianRug(), {
      name: 'rug_vintage',
      normalScale: nScale(0.62),
      specularIntensity: 0.20,
      sheen: 0.48,
      sheenRoughness: 0.80,
      sheenColor: new THREE.Color('#D8CEBC'),
      envMapIntensity: 0.68,
    })
  );

  materials.set(
    'screen_black',
    makePhysical(texFactory.getSatinSurface(rc.screenBlack, { baseRough: 0.33, grainAmp: 0.03, normalAmp: 0.15 }), {
      name: 'screen_black',
      normalScale: nScale(0.06),
      ior: 1.24,
      specularIntensity: 0.12,
      clearcoat: 0.0,
      envMapIntensity: 0.15,
    })
  );

  materials.set(
    'plant_leaf',
    makePhysical(texFactory.getPlantFoliage(rc.plantLeaf), {
      name: 'plant_leaf',
      side: THREE.DoubleSide,
      normalScale: nScale(0.38),
      specularIntensity: 0.46,
      clearcoat: 0.10,
      clearcoatRoughness: 0.46,
      sheen: 0.20,
      sheenRoughness: 0.68,
      sheenColor: new THREE.Color('#789A64'),
      envMapIntensity: 0.78,
    })
  );

  materials.set(
    'soil',
    makePhysical(texFactory.getPottingSoil(rc.soil), {
      name: 'soil',
      normalScale: nScale(0.85),
      specularIntensity: 0.18,
      envMapIntensity: 0.55,
    })
  );

  // Vertex-color & InstancedMesh instanceColor vintage clothbound book jacket (§4.3 旧调书脊)
  materials.set(
    'book_cover',
    makePhysical(texFactory.getLinenFabric('#EEE6D6', { contrast: 0.6 }), {
      name: 'book_cover',
      vertexColors: true,
      normalScale: nScale(0.42),
      ior: 1.20,
      specularIntensity: 0.14,
      sheen: 0.30,
      sheenRoughness: 0.80,
      sheenColor: new THREE.Color('#E6DEC9'),
      envMapIntensity: 0.65,
    })
  );

  // -------------------------------------------------------------------------
  // V2 §4.2 Seven New Vintage Zakka Materials (keys 33..39)
  // -------------------------------------------------------------------------
  // 1. metal_brass: 复古温润黄铜 (#B08D57 + 20% 氧化暗斑 #6E5631, rough 0.32..0.55, metalness 1.0)
  materials.set(
    'metal_brass',
    makePhysical(
      texFactory.getVintageBrass(rc.metalBrass || '#B08D57', rc.metalBrassPatina || '#6E5631'),
      {
        name: 'metal_brass',
        metalness: 1.0,
        roughness: 1.0, // roughnessMap encodes [0.32..0.55] directly
        normalScale: nScale(0.18),
        envMapIntensity: 0.94,
      }
    )
  );

  // 2. wood_oak_natural: 中古栎木 T3 (#B07E4F, rough ~0.62, clearcoat 0.05 擦油感)
  materials.set(
    'wood_oak_natural',
    makePhysical(texFactory.getNaturalOak(rc.woodOakNatural || '#B07E4F'), {
      name: 'wood_oak_natural',
      normalScale: nScale(0.44),
      specularIntensity: 0.56,
      clearcoat: 0.05,
      clearcoatRoughness: 0.58,
      envMapIntensity: 0.78,
    })
  );

  // 3. wood_aged_cedar: 旧杉木 T4 (#B39472, 晚材 #8A6A4A, rough ~0.82, 强直纹+微磕碰)
  materials.set(
    'wood_aged_cedar',
    makePhysical(
      texFactory.getAgedCedar(rc.woodAgedCedar || '#B39472', rc.woodAgedCedarLate || '#8A6A4A'),
      {
        name: 'wood_aged_cedar',
        normalScale: nScale(0.62),
        specularIntensity: 0.32,
        clearcoat: 0.0,
        envMapIntensity: 0.68,
      }
    )
  );

  // 4. leather_cognac: 干邑旧皮 (#8A4E2A, 磨浅 #A86A3E, rough 0.45..0.60, clearcoat 0.15 / ccRough 0.5)
  materials.set(
    'leather_cognac',
    makePhysical(
      texFactory.getCognacLeather(rc.leatherCognac || '#8A4E2A', rc.leatherCognacWorn || '#A86A3E'),
      {
        name: 'leather_cognac',
        normalScale: nScale(0.46),
        specularIntensity: 0.58,
        clearcoat: 0.15,
        clearcoatRoughness: 0.50,
        sheen: 0.14,
        sheenRoughness: 0.78,
        sheenColor: new THREE.Color('#B5794C'),
        envMapIntensity: 0.80,
      }
    )
  );

  // 5. paper_kraft: 牛皮纸 (#B08960, rough ~0.92, sheen 0)
  materials.set(
    'paper_kraft',
    makePhysical(texFactory.getKraftPaper(rc.paperKraft || '#B08960'), {
      name: 'paper_kraft',
      normalScale: nScale(0.36),
      ior: 1.22,
      specularIntensity: 0.22,
      sheen: 0.0,
      clearcoat: 0.0,
      envMapIntensity: 0.62,
    })
  );

  // 6. ceramic_amber: 飴釉陶 (#7A4321 -> #A86A34 流淌 + #C9B59A 口沿露胎, rough ~0.18, clearcoat 0.6)
  materials.set(
    'ceramic_amber',
    makePhysical(
      texFactory.getAmberCeramic(
        rc.ceramicAmber || '#7A4321',
        rc.ceramicAmberFlow || '#A86A34',
        rc.ceramicAmberClay || '#C9B59A'
      ),
      {
        name: 'ceramic_amber',
        normalScale: nScale(0.34),
        specularIntensity: 0.88,
        clearcoat: 0.60,
        clearcoatRoughness: 0.14,
        envMapIntensity: 0.96,
      }
    )
  );

  // 7. fabric_indigo: 藍染古布 (#2E3F5C + 刺子绣 #D8D2C4, rough ~0.85, sheen 0.5 / #4A5F82)
  materials.set(
    'fabric_indigo',
    makePhysical(
      texFactory.getIndigoSashiko(rc.fabricIndigo || '#2E3F5C', rc.sashikoStitch || '#D8D2C4'),
      {
        name: 'fabric_indigo',
        side: THREE.DoubleSide,
        normalScale: nScale(0.55),
        ior: 1.18,
        specularIntensity: 0.08,
        sheen: 0.50,
        sheenRoughness: 0.78,
        sheenColor: new THREE.Color(rc.fabricIndigoSheen || '#4A5F82'),
        envMapIntensity: 0.38,
      }
    )
  );

  // Neutral fallback material if an unknown key is ever queried
  const fallbackMat = makePhysical(
    texFactory.getMattePaint(rc.wallWarmOffwhite, { aged: false }),
    { name: '__fallback__', specularIntensity: 0.35 }
  );

  // -------------------------------------------------------------------------
  // Dynamic Switching: Wall Scheme ('A' | 'B' | 'C') & Overrides
  // -------------------------------------------------------------------------
  function notifyEnvUpdate() {
    if (ctx && typeof ctx.requestEnvUpdate === 'function') {
      ctx.requestEnvUpdate();
    }
  }

  function setWallScheme(schemeId) {
    const id = String(schemeId || 'A').trim().toUpperCase();
    const cfg = schemes[id];
    if (!cfg) {
      console.warn(`[materials] Unknown wall scheme "${schemeId}", ignoring.`);
      return currentScheme;
    }
    currentScheme = id;

    // 1. Upper / main walls
    applyMaps(wallPaintMat, texFactory.getMattePaint(cfg.wallColor, { aged: id === 'B' }));

    // 2. Lower wall / Scheme C vertical V-groove wainscoting
    if (cfg.wallLowerMode === 'wainscot') {
      applyMaps(wallLowerMat, texFactory.getWainscotWood(cfg.wallLowerColor));
      wallLowerMat.normalScale.set(0.72, 0.72);
      wallLowerMat.specularIntensity = 0.68;
      wallLowerMat.clearcoat = 0.08;
    } else {
      applyMaps(wallLowerMat, texFactory.getMattePaint(cfg.wallLowerColor, { aged: id === 'B' }));
      wallLowerMat.normalScale.set(0.26, 0.26);
      wallLowerMat.specularIntensity = 0.30;
      wallLowerMat.clearcoat = 0.0;
    }

    // 3. Ceiling (matte off-white in A/C; golden teak wood in B)
    if (cfg.ceilingMode === 'wood') {
      applyMaps(
        ceilingMat,
        texFactory.getTeakWood(cfg.ceilingColor, { seed: 101, contrast: 0.95, poreContrast: 0.95 })
      );
      ceilingMat.normalScale.set(0.45, 0.45);
      ceilingMat.specularIntensity = 0.62;
      ceilingMat.clearcoat = 0.06;
    } else {
      applyMaps(ceilingMat, texFactory.getMattePaint(cfg.ceilingColor, { aged: false }));
      ceilingMat.normalScale.set(0.22, 0.22);
      ceilingMat.specularIntensity = 0.28;
      ceilingMat.clearcoat = 0.0;
    }

    // 4. Wood Venetian blind slats follow the wall scheme
    applyMaps(
      blindSlatMat,
      texFactory.getTeakWood(cfg.blindColor, {
        seed: 101,
        contrast: 0.55,
        poreContrast: 0.95,
        repeat: [1 / 0.64, 1 / 0.44],
      })
    );

    notifyEnvUpdate();
    return currentScheme;
  }

  function setOverride(groupOrObj, maybeOptionId) {
    let group = groupOrObj;
    let rawOption = maybeOptionId;
    if (groupOrObj && typeof groupOrObj === 'object') {
      group = groupOrObj.group;
      rawOption = groupOrObj.optionId ?? groupOrObj.value ?? groupOrObj.id;
    }
    const g = String(group || '').trim().toLowerCase();
    const optId = normalizeOverrideId(g, rawOption);

    if (g === 'bedding') {
      const opt = overrideDefs.bedding?.byId?.[optId];
      if (!opt) return false;
      currentOverrides.bedding = optId;

      applyMaps(fabricOliveMat, texFactory.getLinenFabric(opt.color, { contrast: optId === 'navy' ? 0.85 : 1.05 }));
      fabricOliveMat.sheenColor.set(opt.sheenColor);
      fabricOliveMat.sheen = optId === 'navy' ? 0.22 : 0.42;
      fabricOliveMat.ior = optId === 'navy' ? 1.16 : 1.20;
      fabricOliveMat.specularIntensity = optId === 'navy' ? 0.06 : 0.10;
      fabricOliveMat.envMapIntensity = optId === 'navy' ? 0.32 : 0.58;

      applyMaps(
        fabricStripeOliveMat,
        texFactory.getStripedFabric(opt.stripePrimary, opt.stripeSecondary, { mode: 'even' })
      );

      notifyEnvUpdate();
      return true;
    }

    if (g === 'cabinet') {
      const opt = overrideDefs.cabinet?.byId?.[optId];
      if (!opt) return false;
      currentOverrides.cabinet = optId;

      applyMaps(cabinetMat, texFactory.getTeakWood(opt.color, cabinetWoodOpts));

      notifyEnvUpdate();
      return true;
    }

    console.warn(`[materials] Unknown override group "${group}"`);
    return false;
  }

  function get(key) {
    if (materials.has(key)) {
      return materials.get(key);
    }
    if (!missingWarned.has(key)) {
      missingWarned.add(key);
      console.warn(`[materials.get] Unknown material key "${key}", returning fallback material.`);
    }
    return fallbackMat;
  }

  // Wire up ctx events automatically when constructed with ctx
  const unsubs = [];
  if (ctx && typeof ctx.on === 'function') {
    unsubs.push(
      ctx.on('wallScheme', (payload) => {
        const id = typeof payload === 'string' ? payload : payload?.scheme ?? payload?.id;
        if (id) setWallScheme(id);
      })
    );
    unsubs.push(
      ctx.on('materialOverride', (payload) => {
        if (payload) setOverride(payload);
      })
    );
  }

  function dispose() {
    for (const off of unsubs) {
      if (typeof off === 'function') off();
    }
    unsubs.length = 0;
    for (const mat of materials.values()) {
      mat.dispose();
    }
    fallbackMat.dispose();
    texFactory.dispose();
  }

  return {
    get,
    has: (key) => materials.has(key),
    keys: () => Array.from(materials.keys()),
    materials: Object.fromEntries(materials),
    palette,
    textures: texFactory,
    setWallScheme,
    setOverride,
    getState: () => ({
      wallScheme: currentScheme,
      overrides: { ...currentOverrides },
    }),
    dispose,
  };
}

export default createMaterialLibrary;
