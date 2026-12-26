// V3 东墙分体衣柜（北段次净衣外套区 + 下方布帘藏 27 寸推车车库；南段 1.80m 和洋衣柜）与床头柜
// 严格按《设计方案-v3.md》精确坐标：x 2.17..2.75, y 0..1.80, z 3.035..4.345，中隔板 z=3.62

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GeometryBatcher, createRNG } from './helpers.js';

// ============================================================================
// 1. 东墙分体衣柜
// ============================================================================
export function buildWardrobe(ctx, cfg) {
  const THREE = ctx.THREE;
  const group = new THREE.Group();
  group.name = 'casework_wardrobe';

  const batch = new GeometryBatcher(ctx);
  const rng = createRNG(80822);

  const w = cfg.wardrobe;
  const { minX, maxX, minZ, maxZ, height } = w;
  const centerZ = (minZ + maxZ) / 2;
  const splitZ = w.splitZ ?? 3.62;

  const coatBay = w.coatBay || {
    minZ: 3.035,
    maxZ: 3.62,
    rodY: 1.64,
    dockTopY: 1.10,
    coatBottomMinY: 1.14,
    dockFloorY: 0.0,
    curtainX: 2.185,
    curtainOpenZ: 3.62,
    curtainClosedZ: 3.035,
  };
  const closedBay = w.closedBay || {
    minZ: 3.62,
    maxZ: 4.345,
    plinthHeight: 0.06,
    midRailBottomY: 0.54,
    midRailTopY: 0.57,
    fusumaBottomY: 0.585,
    fusumaTopY: 1.715,
    topSlabBottomY: 1.76,
    drawerCount: 2,
    fusumaCount: 2,
  };

  const topSlabBottomY = w.topSlabBottomY ?? 1.76;
  const plinthH = w.plinthHeight ?? 0.06;
  const midRailBottomY = w.midRailBottomY ?? 0.54;
  const midRailTopY = w.midRailTopY ?? 0.57;
  const fusumaBottomY = w.fusumaBottomY ?? 0.585;
  const fusumaTopY = w.fusumaTopY ?? 1.715;
  const rodY = w.rodY ?? 1.64;

  const sideT = 0.022;
  const backT = 0.020;
  const innerBackX = maxX - backT;

  // 1.1 天板（全柜贯通，y 1.76..1.80）
  batch.addBox('wood_teak_brown', maxX - minX, 0.040, maxZ - minZ, {
    pos: [(minX + maxX) / 2, height - 0.020, centerZ],
    grain: 'z',
    radius: 0.006,
  });

  // 1.2 北段（z 3.035..3.62）：次净衣外套区 + 推车隐藏车库
  const northZ0 = coatBay.minZ;
  const northZ1 = coatBay.maxZ;
  const northMidZ = (northZ0 + northZ1) / 2;

  // 北端侧板
  batch.addBox('wood_golden_teak', maxX - minX, topSlabBottomY, sideT, {
    pos: [(minX + maxX) / 2, topSlabBottomY / 2, northZ0 + sideT / 2],
    grain: 'y',
    radius: 0.004,
  });

  // 中隔板（z 3.62 附近）
  batch.addBox('wood_golden_teak', maxX - minX, topSlabBottomY, sideT, {
    pos: [(minX + maxX) / 2, topSlabBottomY / 2, splitZ - sideT / 2],
    grain: 'y',
    radius: 0.004,
  });

  // 北段背板
  const northInnerZ0 = northZ0 + sideT;
  const northInnerZ1 = splitZ - sideT;
  const northInnerW = northInnerZ1 - northInnerZ0;
  const northInnerMidZ = (northInnerZ0 + northInnerZ1) / 2;
  batch.addBox('wood_golden_teak', backT, topSlabBottomY, northInnerW, {
    pos: [innerBackX + backT / 2, topSlabBottomY / 2, northInnerMidZ],
    grain: 'y',
    radius: 0.003,
  });

  // 北段顶部封板
  batch.addBox('wood_golden_teak', maxX - minX - 0.004, 0.040, northInnerW, {
    pos: [(minX + maxX) / 2, topSlabBottomY - 0.020, northInnerMidZ],
    grain: 'z',
    radius: 0.003,
  });

  // 挂衣杆（黑铁）
  const rodX = 2.47;
  batch.addCylinder('metal_black', 0.0095, 0.0095, northInnerW - 0.02, 14, {
    pos: [rodX, rodY, northInnerMidZ],
    rot: [Math.PI / 2, 0, 0],
  });
  for (const rz of [northInnerZ0 + 0.012, northInnerZ1 - 0.012]) {
    batch.addCylinder('metal_black', 0.020, 0.020, 0.010, 14, {
      pos: [rodX, rodY, rz],
      rot: [Math.PI / 2, 0, 0],
    });
  }

  // 4 件常穿短外套/卫衣
  const coatMats = ['fabric_olive', 'fabric_linen_oat', 'fabric_navy', 'fabric_stripe_cream'];
  const coatCount = 4;
  const coatSpan = northInnerW - 0.10;
  for (let i = 0; i < coatCount; i++) {
    const gz = northInnerZ0 + 0.06 + (i / Math.max(1, coatCount - 1)) * coatSpan;
    const matKey = coatMats[i % coatMats.length];
    const shoulderY = rodY - 0.075;
    const hemY = 1.16 + rng() * 0.06;
    const gLen = shoulderY - hemY;
    const gWidth = 0.30 + rng() * 0.04;
    const gThick = 0.034 + rng() * 0.014;
    const gYaw = (rng() - 0.5) * 0.06;

    batch.addTorus('metal_black', 0.015, 0.0024, 6, 12, {
      pos: [rodX, rodY + 0.004, gz],
      rot: [0, Math.PI / 2, 0],
      arc: Math.PI * 1.4,
    });
    batch.addBox('wood_oak_natural', gWidth * 0.86, 0.012, 0.010, {
      pos: [rodX, shoulderY + 0.018, gz],
      rot: [0, gYaw, 0],
      radius: 0.004,
    });
    batch.addBox(matKey, gWidth, 0.095, gThick, {
      pos: [rodX, shoulderY - 0.030, gz],
      rot: [0, gYaw, 0],
      radius: 0.015,
      segments: 2,
    });
    const bodyLen = Math.max(0.20, gLen - 0.070);
    batch.addBox(matKey, gWidth * 1.03, bodyLen, gThick * 1.12, {
      pos: [rodX + (rng() - 0.5) * 0.010, shoulderY - 0.070 - bodyLen / 2, gz],
      rot: [0, gYaw + (rng() - 0.5) * 0.04, (rng() - 0.5) * 0.022],
      radius: 0.014,
      segments: 2,
    });
  }

  // 侧板小挂钩 + 帆布包
  for (let i = 0; i < 2; i++) {
    const hz = northInnerZ1 - 0.03 - i * 0.06;
    batch.addCylinder('metal_black', 0.004, 0.004, 0.030, 10, {
      pos: [rodX - 0.10, 1.30 - i * 0.10, hz],
      rot: [0, 0, Math.PI / 2],
    });
    batch.addSphere('metal_black', 0.007, 10, 8, {
      pos: [rodX - 0.115, 1.30 - i * 0.10, hz],
    });
  }
  batch.addBox('fabric_linen_oat', 0.020, 0.24, 0.20, {
    pos: [rodX - 0.13, 1.16, northInnerZ1 - 0.03],
    radius: 0.010,
    segments: 2,
  });
  batch.addBox('fabric_linen_oat', 0.014, 0.10, 0.030, {
    pos: [rodX - 0.13, 1.30, northInnerZ1 - 0.03],
    radius: 0.006,
  });

  // 车库顶部横梁
  batch.addBox('wood_golden_teak', 0.030, 0.020, northInnerW, {
    pos: [minX + 0.015, 1.11, northInnerMidZ],
    grain: 'z',
    radius: 0.003,
  });

  // 前口细黄铜帘杆
  const curtainX = coatBay.curtainX ?? 2.185;
  const curtainRodY = 1.10;
  batch.addCylinder('metal_brass', 0.007, 0.007, northInnerW - 0.02, 12, {
    pos: [curtainX, curtainRodY, northInnerMidZ],
    rot: [Math.PI / 2, 0, 0],
  });
  for (const rz of [northInnerZ0 + 0.010, northInnerZ1 - 0.010]) {
    batch.addCylinder('metal_brass', 0.014, 0.014, 0.010, 12, {
      pos: [curtainX, curtainRodY, rz],
      rot: [Math.PI / 2, 0, 0],
    });
  }

  // 1.3 南段（z 3.62..4.345）：1.80m 和洋折衷衣柜
  const southZ0 = closedBay.minZ;
  const southZ1 = closedBay.maxZ;

  // 南端侧板
  batch.addBox('wood_golden_teak', maxX - minX, topSlabBottomY, sideT, {
    pos: [(minX + maxX) / 2, topSlabBottomY / 2, southZ1 - sideT / 2],
    grain: 'y',
    radius: 0.004,
  });

  // 南段背板
  const southInnerZ0 = splitZ;
  const southInnerZ1 = southZ1 - sideT;
  const southInnerW = southInnerZ1 - southInnerZ0;
  const southInnerMidZ = (southInnerZ0 + southInnerZ1) / 2;
  batch.addBox('wood_golden_teak', backT, topSlabBottomY, southInnerW, {
    pos: [innerBackX + backT / 2, topSlabBottomY / 2, southInnerMidZ],
    grain: 'y',
    radius: 0.003,
  });

  // 台輪
  batch.addBox('wood_teak_brown', 0.53, plinthH, southInnerW - 0.02, {
    pos: [2.465, plinthH / 2, southInnerMidZ],
    grain: 'z',
    radius: 0.003,
  });

  // 底部抽屉箱体背衬
  batch.addBox('wood_teak_brown', 0.52, midRailBottomY - plinthH, southInnerW - 0.004, {
    pos: [2.47, (plinthH + midRailBottomY) / 2, southInnerMidZ],
    grain: 'z',
    radius: 0.003,
  });

  // 下部 2 只抽屉
  const drawerZ0 = southInnerZ0 + 0.025;
  const drawerZ1 = southInnerZ1 - 0.003;
  const drawerW = drawerZ1 - drawerZ0;
  const drawerMidZ = (drawerZ0 + drawerZ1) / 2;
  const drawers = [
    { id: 'D1', y0: 0.075, y1: 0.300 },
    { id: 'D2', y0: 0.315, y1: 0.540 },
  ];

  for (const d of drawers) {
    const dh = d.y1 - d.y0;
    const dy = (d.y0 + d.y1) / 2;
    batch.addBox('wood_golden_teak', 0.020, dh, drawerW, {
      pos: [2.20, dy, drawerMidZ],
      grain: 'z',
      radius: 0.004,
    });
    batch.addBox('wood_teak_brown', 0.006, 0.016, drawerW * 0.42, {
      pos: [2.188, d.y1 - 0.030, drawerMidZ],
      grain: 'z',
      radius: 0.002,
    });
  }

  // 中框
  batch.addBox('wood_teak_brown', 0.048, midRailTopY - midRailBottomY, southInnerW, {
    pos: [2.214, (midRailBottomY + midRailTopY) / 2, southInnerMidZ],
    grain: 'z',
    radius: 0.003,
  });
  batch.addBox('wood_golden_teak', 0.495, 0.026, southInnerW, {
    pos: [2.482, (midRailBottomY + midRailTopY) / 2 + 0.002, southInnerMidZ],
    grain: 'z',
    radius: 0.003,
  });
  for (const rx of [2.188, 2.210, 2.232]) {
    batch.addBox('wood_teak_brown', 0.005, 0.010, southInnerW, {
      pos: [rx, midRailTopY + 0.004, southInnerMidZ],
      grain: 'z',
      radius: 0.001,
    });
  }

  // 上框（鴨居）
  batch.addBox('wood_teak_brown', 0.042, topSlabBottomY - fusumaTopY, southInnerW, {
    pos: [2.211, (fusumaTopY + topSlabBottomY) / 2, southInnerMidZ],
    grain: 'z',
    radius: 0.003,
  });
  batch.addBox('wood_golden_teak', 0.50, 0.024, southInnerW, {
    pos: [2.48, topSlabBottomY - 0.012, southInnerMidZ],
    grain: 'z',
    radius: 0.003,
  });

  // 上部两扇和纸襖推拉门
  const addFusumaLeaf = ({ xMin, xMax, zMin, zMax, pullZ }) => {
    const thick = xMax - xMin;
    const midX = (xMin + xMax) / 2;
    const pW = zMax - zMin;
    const midZ = (zMin + zMax) / 2;
    const pH = fusumaTopY - fusumaBottomY;
    const midY = (fusumaBottomY + fusumaTopY) / 2;
    const border = 0.022;

    batch.addFrame('wood_teak_brown', pW, pH, thick, border, {
      pos: [midX, midY, midZ],
      faceAxis: 'x',
      radius: 0.0025,
    });
    batch.addBox('washi_paper', thick - 0.006, pH - border * 1.9, pW - border * 1.9, {
      pos: [midX, midY, midZ],
      grain: 'y',
      uvScale: 1.15,
      radius: 0.001,
    });
    const faceX = xMin + 0.003;
    const pullY = 1.10;
    batch.addTorus('metal_brass', 0.0275, 0.0038, 10, 24, {
      pos: [faceX - 0.001, pullY, pullZ],
      rot: [0, Math.PI / 2, 0],
    });
    batch.addCylinder('wood_teak_brown', 0.0245, 0.0245, 0.004, 20, {
      pos: [faceX + 0.001, pullY, pullZ],
      rot: [0, 0, Math.PI / 2],
    });
  };

  addFusumaLeaf({
    xMin: 2.190,
    xMax: 2.208,
    zMin: southInnerZ0 + 0.022,
    zMax: southInnerZ0 + 0.022 + 0.355,
    pullZ: southInnerZ0 + 0.080,
  });
  addFusumaLeaf({
    xMin: 2.212,
    xMax: 2.230,
    zMin: southInnerZ0 + 0.030,
    zMax: southInnerZ0 + 0.030 + 0.355,
    pullZ: southInnerZ0 + 0.030 + 0.355 - 0.060,
  });

  // 南段柜内陈设
  const southRodX = 2.47;
  const southRodY = 1.60;
  batch.addCylinder('metal_brass', 0.0095, 0.0095, southInnerW - 0.02, 14, {
    pos: [southRodX, southRodY, southInnerMidZ],
    rot: [Math.PI / 2, 0, 0],
  });
  for (const rz of [southInnerZ0 + 0.012, southInnerZ1 - 0.012]) {
    batch.addCylinder('metal_brass', 0.022, 0.022, 0.012, 14, {
      pos: [southRodX, southRodY, rz],
      rot: [Math.PI / 2, 0, 0],
    });
  }

  const southGarmentMats = ['fabric_olive', 'fabric_linen_oat', 'fabric_navy', 'fabric_honey'];
  for (let i = 0; i < southGarmentMats.length; i++) {
    const gz = southInnerZ0 + 0.10 + i * 0.085;
    const matKey = southGarmentMats[i];
    const hemY = 0.86 + rng() * 0.13;
    const shoulderY = southRodY - 0.082;
    const gLen = shoulderY - hemY;
    const gWidth = 0.34 + rng() * 0.05;
    const gThick = 0.036 + rng() * 0.016;
    const gYaw = (rng() - 0.5) * 0.07;

    batch.addTorus('metal_brass', 0.016, 0.0026, 6, 12, {
      pos: [southRodX, southRodY + 0.004, gz],
      rot: [0, Math.PI / 2, 0],
      arc: Math.PI * 1.4,
    });
    batch.addBox('wood_oak_natural', gWidth * 0.86, 0.013, 0.010, {
      pos: [southRodX, shoulderY + 0.020, gz],
      rot: [0, gYaw, 0],
      radius: 0.004,
    });
    batch.addBox(matKey, gWidth, 0.10, gThick, {
      pos: [southRodX, shoulderY - 0.032, gz],
      rot: [0, gYaw, 0],
      radius: 0.016,
      segments: 2,
    });
    const bodyLen = Math.max(0.28, gLen - 0.075);
    batch.addBox(matKey, gWidth * 1.03, bodyLen, gThick * 1.12, {
      pos: [southRodX + (rng() - 0.5) * 0.012, shoulderY - 0.075 - bodyLen / 2, gz],
      rot: [0, gYaw + (rng() - 0.5) * 0.04, (rng() - 0.5) * 0.025],
      radius: 0.015,
      segments: 2,
    });
  }

  // 内底陈设：藤编筐 + 叠放针织毛衣
  const intFloorY = midRailTopY;
  batch.addBox('rattan_weave', 0.36, 0.19, 0.30, {
    pos: [2.46, intFloorY + 0.095, southInnerZ0 + 0.30],
    radius: 0.014,
  });
  batch.addBox('rattan_weave', 0.37, 0.016, 0.31, {
    pos: [2.46, intFloorY + 0.186, southInnerZ0 + 0.30],
    radius: 0.006,
  });
  batch.addBox('fabric_linen_oat', 0.32, 0.068, 0.22, {
    pos: [2.47, intFloorY + 0.034, southInnerZ0 + 0.58],
    rot: [0, 0.05, 0],
    radius: 0.015,
  });
  batch.addBox('fabric_olive', 0.30, 0.062, 0.21, {
    pos: [2.47, intFloorY + 0.098, southInnerZ0 + 0.58],
    rot: [0, -0.04, 0],
    radius: 0.015,
  });
  batch.addBox('fabric_indigo', 0.28, 0.052, 0.19, {
    pos: [2.47, intFloorY + 0.152, southInnerZ0 + 0.58],
    rot: [0, 0.07, 0],
    radius: 0.014,
  });

  batch.commit(group, 'wardrobe');

  // 1.4 推车隐藏车库布帘（独立 Mesh）
  const curtainGroup = new THREE.Group();
  curtainGroup.name = 'wardrobe_dock_curtain';
  curtainGroup.userData.skipMerge = true;

  const curtainPivotZ = northInnerZ1 - 0.02;
  curtainGroup.position.set(curtainX, curtainRodY, curtainPivotZ);

  const curtainMat = ctx.mat('fabric_indigo').clone();
  curtainMat.side = THREE.DoubleSide;
  const curtainW = northInnerW + 0.004;
  const curtainH = 1.07;

  const pleatCount = 12;
  const pleatW = curtainW / pleatCount;
  const curtainGeoList = [];
  for (let i = 0; i < pleatCount; i++) {
    const pz = -(i + 0.5) * pleatW;
    const waveX = (i % 2 === 0 ? 1 : -1) * 0.007;
    const geo = new THREE.BoxGeometry(0.012, curtainH, pleatW * 1.02);
    geo.translate(waveX, -curtainH / 2, pz);
    curtainGeoList.push(geo);
  }
  const mergedCurtain = mergeGeometries(curtainGeoList, false);
  for (const g of curtainGeoList) g.dispose();

  const curtainMesh = new THREE.Mesh(mergedCurtain, curtainMat);
  curtainMesh.name = 'wardrobe_dock_curtain_mesh';
  curtainMesh.userData.skipMerge = true;
  if (typeof ctx.shadow === 'function') {
    ctx.shadow(curtainMesh);
  } else {
    curtainMesh.castShadow = true;
    curtainMesh.receiveShadow = true;
  }
  curtainGroup.add(curtainMesh);

  const ringGeoList = [];
  for (let i = 0; i < pleatCount; i++) {
    const pz = -(i + 0.5) * pleatW;
    const ring = new THREE.TorusGeometry(0.010, 0.0022, 6, 12);
    ring.rotateY(Math.PI / 2);
    ring.translate(0, 0.0, pz);
    ringGeoList.push(ring);
  }
  const mergedRings = mergeGeometries(ringGeoList, false);
  for (const g of ringGeoList) g.dispose();
  const ringMesh = new THREE.Mesh(mergedRings, ctx.mat('metal_brass'));
  ringMesh.name = 'wardrobe_dock_curtain_rings';
  ringMesh.userData.skipMerge = true;
  curtainGroup.add(ringMesh);

  group.add(curtainGroup);

  const curtainState = {
    current: 1.0,
    target: 1.0,
    animating: false,
    startScale: 1.0,
    startTime: 0,
    duration: 0.7,
  };

  const applyCurtainScale = (s) => {
    curtainGroup.scale.z = s;
  };
  applyCurtainScale(1.0);

  const onGamingMode = (mode) => {
    curtainState.startScale = curtainState.current;
    curtainState.target = mode === 'gaming' ? 0.20 : 1.0;
    curtainState.startTime = performance.now() / 1000;
    curtainState.animating = true;
  };

  if (typeof ctx.on === 'function') {
    ctx.on('gamingMode', onGamingMode);
  }

  const updateCurtain = () => {
    if (!curtainState.animating) return;
    const now = performance.now() / 1000;
    const t = Math.min(1, (now - curtainState.startTime) / curtainState.duration);
    const eased = t * t * (3 - 2 * t);
    const s = curtainState.startScale + (curtainState.target - curtainState.startScale) * eased;
    curtainState.current = s;
    applyCurtainScale(s);
    if (t >= 1) {
      curtainState.animating = false;
      curtainState.current = curtainState.target;
      applyCurtainScale(curtainState.target);
    }
  };

  if (typeof ctx.onFrame === 'function') {
    ctx.onFrame(updateCurtain);
  }

  const initialMode = ctx.state && ctx.state.gamingMode ? ctx.state.gamingMode : 'hidden';
  curtainState.current = initialMode === 'gaming' ? 0.20 : 1.0;
  curtainState.target = curtainState.current;
  applyCurtainScale(curtainState.current);

  return group;
}

export { buildWardrobe as buildOshiire };

// ============================================================================
// 2. 床头柜（东墙 x 2.35..2.77, z 1.44..1.84, y 0..0.50）
// ============================================================================
export function buildNightstand(ctx, cfg, bookCollector) {
  const THREE = ctx.THREE;
  const group = new THREE.Group();
  group.name = 'casework_nightstand';

  const batch = new GeometryBatcher(ctx);
  const rng = createRNG(90905);

  const ns = cfg.nightstand;
  const { minX, maxX, minZ, maxZ, height } = ns;
  const depth = maxX - minX;
  const width = maxZ - minZ;
  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;

  const legH = 0.14;
  const boardT = 0.020;
  const boxBottomY = legH;
  const boxTopY = height - 0.024;
  const boxH = boxTopY - boxBottomY;

  // 四条细腿（胡桃木，内缩 3cm）
  const legInset = 0.030;
  const legT = 0.028;
  const legPositions = [
    [minX + legInset + legT / 2, minZ + legInset + legT / 2],
    [minX + legInset + legT / 2, maxZ - legInset - legT / 2],
    [maxX - legInset - legT / 2, minZ + legInset + legT / 2],
    [maxX - legInset - legT / 2, maxZ - legInset - legT / 2],
  ];
  for (const [lx, lz] of legPositions) {
    batch.addBox('wood_teak_brown', legT, legH, legT, {
      pos: [lx, legH / 2, lz],
      grain: 'y',
      radius: 0.004,
    });
  }

  // 柜体（胡桃木箱体）
  batch.addBox('wood_golden_teak', depth, boxH, width, {
    pos: [centerX, boxBottomY + boxH / 2, centerZ],
    grain: 'z',
    radius: 0.005,
  });

  // 台面（柚木棕，略外挑 1cm）
  batch.addBox('wood_teak_brown', depth + 0.020, 0.024, width + 0.020, {
    pos: [centerX, height - 0.012, centerZ],
    grain: 'z',
    radius: 0.006,
  });

  // 单抽面板（前平面 x = minX - 0.002）
  const drawerH = boxH - 0.030;
  const drawerY = boxBottomY + boxH / 2;
  batch.addBox('wood_golden_teak', 0.018, drawerH, width - 0.030, {
    pos: [minX - 0.002, drawerY, centerZ],
    grain: 'z',
    radius: 0.004,
  });
  // 内嵌拉手槽
  batch.addBox('wood_teak_brown', 0.006, 0.014, width * 0.40, {
    pos: [minX - 0.012, drawerY + drawerH / 2 - 0.028, centerZ],
    grain: 'z',
    radius: 0.002,
  });

  // 台面陈设：小台灯（黄铜底座 + 和纸灯罩）
  const lampX = centerX + 0.06;
  const lampZ = centerZ - 0.06;
  batch.addCylinder('metal_brass', 0.045, 0.050, 0.014, 20, {
    pos: [lampX, height + 0.007, lampZ],
  });
  batch.addCylinder('metal_brass', 0.008, 0.008, 0.16, 12, {
    pos: [lampX, height + 0.094, lampZ],
  });
  batch.addCylinder('washi_paper', 0.070, 0.095, 0.14, 20, {
    pos: [lampX, height + 0.245, lampZ],
  });

  // 台面陈设：小陶杯 + 书
  batch.addCylinder('ceramic_white', 0.032, 0.028, 0.070, 16, {
    pos: [centerX - 0.08, height + 0.035, centerZ + 0.08],
  });
  batch.addBox('fabric_linen_oat', 0.14, 0.022, 0.20, {
    pos: [centerX - 0.02, height + 0.011, centerZ + 0.02],
    rot: [0, 0.12, 0],
    radius: 0.003,
  });
  batch.addBox('fabric_indigo', 0.13, 0.018, 0.19, {
    pos: [centerX - 0.02, height + 0.031, centerZ + 0.02],
    rot: [0, -0.06, 0],
    radius: 0.003,
  });

  batch.commit(group, 'nightstand');

  // 可选：登记可拾取书籍
  if (typeof bookCollector === 'function') {
    bookCollector({
      id: 'nightstand_book',
      position: [centerX - 0.02, height + 0.031, centerZ + 0.02],
      title: '夜读随笔',
    });
  }

  return group;
}

export default { buildWardrobe, buildOshiire: buildWardrobe, buildNightstand };
