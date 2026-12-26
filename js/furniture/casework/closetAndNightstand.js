// V3 东墙分体衣柜（北段 40cm 全高开放次净衣区 + 南段 91cm 1.80m 和洋衣柜）与床头柜
// 坐标：x 2.17..2.75, y 0..1.80, z 3.035..4.345，中隔板 z=3.435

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
  const splitZ = w.splitZ ?? 3.435;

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
  const rodX = 2.46;

  // 1.1 天板（全柜贯通，y 1.76..1.80）
  batch.addBox('wood_teak_brown', maxX - minX, 0.040, maxZ - minZ, {
    pos: [(minX + maxX) / 2, height - 0.020, centerZ],
    grain: 'z',
    radius: 0.006,
  });

  // 1.2 北段（z 3.035..3.435，40cm 全高开放次净衣区）
  const northZ0 = minZ;
  const northZ1 = splitZ;
  const northInnerZ0 = northZ0 + sideT;
  const northInnerZ1 = northZ1 - sideT;
  const northInnerW = northInnerZ1 - northInnerZ0;
  const northInnerMidZ = (northInnerZ0 + northInnerZ1) / 2;

  // 北端侧板 + 中隔板
  batch.addBox('wood_golden_teak', maxX - minX, topSlabBottomY, sideT, {
    pos: [(minX + maxX) / 2, topSlabBottomY / 2, northZ0 + sideT / 2],
    grain: 'y',
    radius: 0.004,
  });
  batch.addBox('wood_golden_teak', maxX - minX, topSlabBottomY, sideT, {
    pos: [(minX + maxX) / 2, topSlabBottomY / 2, splitZ - sideT / 2],
    grain: 'y',
    radius: 0.004,
  });

  // 北段背板
  batch.addBox('wood_golden_teak', backT, topSlabBottomY, northInnerW, {
    pos: [innerBackX + backT / 2, topSlabBottomY / 2, northInnerMidZ],
    grain: 'y',
    radius: 0.003,
  });

  // 北段台輪 + 底板 + 中搁板
  batch.addBox('wood_teak_brown', maxX - minX - 0.004, plinthH, northInnerW, {
    pos: [(minX + maxX) / 2, plinthH / 2, northInnerMidZ],
    grain: 'z',
    radius: 0.003,
  });
  batch.addBox('wood_golden_teak', maxX - minX - 0.004, 0.022, northInnerW, {
    pos: [(minX + maxX) / 2, 0.071, northInnerMidZ],
    grain: 'z',
    radius: 0.003,
  });
  batch.addBox('wood_golden_teak', maxX - minX - 0.004, 0.022, northInnerW, {
    pos: [(minX + maxX) / 2, 0.451, northInnerMidZ],
    grain: 'z',
    radius: 0.003,
  });

  // 挂衣杆（哑光黑）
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

  // 4 件常穿外套/卫衣（长下摆）
  const coatMats = ['fabric_olive', 'fabric_navy', 'fabric_linen_oat', 'fabric_charcoal'];
  const coatCount = 4;
  const coatSpan = northInnerW - 0.10;
  for (let i = 0; i < coatCount; i++) {
    const gz = northInnerZ0 + 0.06 + (i / Math.max(1, coatCount - 1)) * coatSpan;
    const matKey = coatMats[i % coatMats.length];
    const shoulderY = rodY - 0.075;
    const hemY = 0.80 + rng() * 0.25;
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

  // 北内壁小黄铜包钩
  for (let i = 0; i < 2; i++) {
    const hz = northInnerZ0 + 0.03;
    batch.addCylinder('metal_brass', 0.004, 0.004, 0.030, 10, {
      pos: [rodX - 0.10, 1.30 - i * 0.10, hz],
      rot: [0, 0, Math.PI / 2],
    });
    batch.addSphere('metal_brass', 0.007, 10, 8, {
      pos: [rodX - 0.115, 1.30 - i * 0.10, hz],
    });
  }

  // 中搁板（y 0.462）：帆布背包 + 折叠针织
  batch.addBox('fabric_linen_oat', 0.020, 0.24, 0.20, {
    pos: [rodX - 0.13, 0.60, northInnerMidZ - 0.02],
    radius: 0.010,
    segments: 2,
  });
  batch.addBox('fabric_linen_oat', 0.014, 0.10, 0.030, {
    pos: [rodX - 0.13, 0.74, northInnerMidZ - 0.02],
    radius: 0.006,
  });
  for (let i = 0; i < 2; i++) {
    batch.addBox('fabric_linen_oat', 0.22, 0.045, 0.16, {
      pos: [rodX - 0.02, 0.485 + i * 0.05, northInnerMidZ + 0.10],
      radius: 0.008,
      segments: 2,
    });
  }

  // 底板（y 0.082）：2 个编织/牛皮纸收纳盒
  const boxMats = ['rattan_weave', 'paper_kraft'];
  for (let i = 0; i < 2; i++) {
    const bz = northInnerZ0 + 0.10 + i * 0.17;
    batch.addBox(boxMats[i], 0.24, 0.16, 0.15, {
      pos: [rodX - 0.02, 0.162, bz],
      radius: 0.008,
      segments: 2,
    });
  }

  // 1.3 南段（z 3.435..4.345，91cm 1.80m 和洋衣柜）
  const southZ0 = splitZ;
  const southZ1 = maxZ;
  const southInnerZ0 = southZ0 + sideT;
  const southInnerZ1 = southZ1 - sideT;
  const southInnerW = southInnerZ1 - southInnerZ0;
  const southInnerMidZ = (southInnerZ0 + southInnerZ1) / 2;

  // 南端侧板
  batch.addBox('wood_golden_teak', maxX - minX, topSlabBottomY, sideT, {
    pos: [(minX + maxX) / 2, topSlabBottomY / 2, southZ1 - sideT / 2],
    grain: 'y',
    radius: 0.004,
  });

  // 南段背板
  batch.addBox('wood_golden_teak', backT, topSlabBottomY, southInnerW, {
    pos: [innerBackX + backT / 2, topSlabBottomY / 2, southInnerMidZ],
    grain: 'y',
    radius: 0.003,
  });

  // 台輪
  batch.addBox('wood_teak_brown', maxX - minX - 0.004, plinthH, southInnerW, {
    pos: [(minX + maxX) / 2, plinthH / 2, southInnerMidZ],
    grain: 'z',
    radius: 0.003,
  });

  // V3.3 下部合并为 1 个大型棉被/换季衣物推拉门通仓（净尺寸 86×50×48cm ≈ 206L，0cm 开门半径不撞书桌绿植）
  const lowBayH = midRailBottomY - plinthH; // 0.48m
  const lowBayMidY = plinthH + lowBayH / 2;
  // 仓底板
  batch.addBox('wood_golden_teak', maxX - minX - 0.02, 0.018, southInnerW, {
    pos: [(minX + maxX) / 2, plinthH + 0.009, southInnerMidZ],
    grain: 'z',
    radius: 0.002,
  });
  // 仓内展示：1 床折叠厚冬被（左）+ 过季厚衣收纳袋（右），清晰验证容积充裕
  batch.addBox('fabric_linen_oat', 0.42, 0.24, 0.42, {
    pos: [minX + 0.30, plinthH + 0.14, southInnerZ0 + 0.24],
    radius: 0.045,
    segments: 2,
  });
  batch.addBox('fabric_stripe_cream', 0.40, 0.14, 0.40, {
    pos: [minX + 0.30, plinthH + 0.33, southInnerZ0 + 0.24],
    radius: 0.032,
    segments: 2,
  });
  batch.addBox('fabric_olive', 0.40, 0.26, 0.34, {
    pos: [minX + 0.30, plinthH + 0.15, southInnerZ1 - 0.20],
    radius: 0.030,
    segments: 2,
  });
  // 双扇胡桃木推拉移门（北扇微微滑开 10cm 露出棉被一角，无外拉抽屉零碰撞）
  const lowDoorW = southInnerW / 2 + 0.015;
  const lowDoorH = lowBayH - 0.018;
  // 北扇（外轨，微开向南偏移 0.10m）
  const lowNorthZ = southInnerZ0 + lowDoorW / 2 + 0.10;
  batch.addBox('wood_golden_teak', 0.016, lowDoorH, lowDoorW, {
    pos: [minX + 0.012, lowBayMidY, lowNorthZ],
    grain: 'z',
    radius: 0.003,
  });
  batch.addBox('wood_teak_brown', 0.006, 0.10, 0.018, {
    pos: [minX + 0.004, lowBayMidY, lowNorthZ - lowDoorW / 2 + 0.045],
    radius: 0.002,
  });
  // 南扇（内轨，靠南关闭）
  const lowSouthZ = southInnerZ1 - lowDoorW / 2;
  batch.addBox('wood_golden_teak', 0.016, lowDoorH, lowDoorW, {
    pos: [minX + 0.030, lowBayMidY, lowSouthZ],
    grain: 'z',
    radius: 0.003,
  });
  batch.addBox('wood_teak_brown', 0.006, 0.10, 0.018, {
    pos: [minX + 0.022, lowBayMidY, lowSouthZ + lowDoorW / 2 - 0.045],
    radius: 0.002,
  });

  // 中横档（y 0.54..0.57）
  batch.addBox('wood_teak_brown', maxX - minX - 0.004, midRailTopY - midRailBottomY, southInnerW, {
    pos: [(minX + maxX) / 2, (midRailBottomY + midRailTopY) / 2, southInnerMidZ],
    grain: 'z',
    radius: 0.003,
  });

  // 内部挂衣杆 + 衬衫 + 藤篮 + 折叠毛衣
  batch.addCylinder('metal_brass', 0.009, 0.009, southInnerW - 0.02, 14, {
    pos: [rodX, rodY, southInnerMidZ],
    rot: [Math.PI / 2, 0, 0],
  });
  const shirtMats = ['fabric_linen_oat', 'fabric_navy', 'fabric_stripe_cream'];
  for (let i = 0; i < 3; i++) {
    const gz = southInnerZ0 + 0.10 + i * 0.12;
    batch.addBox(shirtMats[i % shirtMats.length], 0.28, 0.55, 0.030, {
      pos: [rodX, rodY - 0.34, gz],
      radius: 0.012,
      segments: 2,
    });
  }
  batch.addBox('rattan_weave', 0.26, 0.18, 0.22, {
    pos: [rodX - 0.02, 0.66, southInnerZ1 - 0.16],
    radius: 0.008,
    segments: 2,
  });
  for (let i = 0; i < 2; i++) {
    batch.addBox('fabric_linen_oat', 0.24, 0.05, 0.18, {
      pos: [rodX - 0.02, 0.60 + i * 0.055, southInnerZ0 + 0.16],
      radius: 0.008,
      segments: 2,
    });
  }

  // 2 扇障子纸推拉门（y 0.585..1.715）
  const fusumaH = fusumaTopY - fusumaBottomY;
  const fusumaMidY = (fusumaBottomY + fusumaTopY) / 2;
  const doorW = southInnerW / 2;
  for (let i = 0; i < 2; i++) {
    const dz = southInnerZ0 + doorW * (i + 0.5);
    const dx = minX + 0.012 + i * 0.014;
    // 和纸面板
    batch.addBox('washi_paper', 0.010, fusumaH - 0.04, doorW - 0.04, {
      pos: [dx, fusumaMidY, dz],
      radius: 0.002,
    });
    // 细木框
    batch.addBox('wood_teak_brown', 0.014, 0.030, doorW, {
      pos: [dx, fusumaBottomY + 0.015, dz],
      radius: 0.003,
    });
    batch.addBox('wood_teak_brown', 0.014, 0.030, doorW, {
      pos: [dx, fusumaTopY - 0.015, dz],
      radius: 0.003,
    });
    batch.addBox('wood_teak_brown', 0.014, fusumaH, 0.030, {
      pos: [dx, fusumaMidY, dz - doorW / 2 + 0.015],
      radius: 0.003,
    });
    batch.addBox('wood_teak_brown', 0.014, fusumaH, 0.030, {
      pos: [dx, fusumaMidY, dz + doorW / 2 - 0.015],
      radius: 0.003,
    });
    // 黄铜圆形引手
    batch.addCylinder('metal_brass', 0.018, 0.018, 0.008, 14, {
      pos: [dx - 0.008, fusumaMidY, dz + (i === 0 ? doorW / 2 - 0.06 : -doorW / 2 + 0.06)],
      rot: [0, 0, Math.PI / 2],
    });
  }

  // 提交合批几何体
  batch.commit(group, 'wardrobe');
  return group;
}

export { buildWardrobe as buildOshiire };

// ============================================================================
// 2. 床头柜（东墙 x 2.35..2.77, z 1.44..1.84, y 0..0.50，抽屉朝 -x 屋内）
// ============================================================================
export function buildNightstand(ctx, cfg) {
  const THREE = ctx.THREE;
  const group = new THREE.Group();
  group.name = 'casework_nightstand';

  const batch = new GeometryBatcher(ctx);
  const n = cfg.nightstand || {};
  const minX = n.minX ?? 2.35;
  const maxX = n.maxX ?? 2.77;
  const minZ = n.minZ ?? 1.44;
  const maxZ = n.maxZ ?? 1.84;
  const height = n.height ?? 0.50;
  const centerX = (minX + maxX) / 2;
  const centerZ = (minZ + maxZ) / 2;
  const w = maxX - minX;
  const d = maxZ - minZ;

  // 收分木腿
  const legH = 0.14;
  for (const lx of [minX + 0.04, maxX - 0.04]) {
    for (const lz of [minZ + 0.04, maxZ - 0.04]) {
      batch.addCylinder('wood_teak_brown', 0.015, 0.010, legH, 12, {
        pos: [lx, legH / 2, lz],
      });
    }
  }
  // 主柜箱
  const bodyH = height - legH - 0.024;
  batch.addBox('wood_golden_teak', w, bodyH, d, {
    pos: [centerX, legH + bodyH / 2, centerZ],
    grain: 'z',
    radius: 0.005,
  });
  // 台面
  batch.addBox('wood_teak_brown', w + 0.016, 0.024, d + 0.016, {
    pos: [centerX, height - 0.012, centerZ],
    grain: 'z',
    radius: 0.005,
  });
  // 抽屉面板（朝 -x 屋内）+ 内嵌木拉手
  batch.addBox('wood_golden_teak', 0.014, 0.14, d - 0.04, {
    pos: [minX - 0.004, height - 0.105, centerZ],
    grain: 'z',
    radius: 0.003,
  });
  batch.addBox('wood_teak_brown', 0.006, 0.014, 0.10, {
    pos: [minX - 0.012, height - 0.075, centerZ],
    grain: 'z',
    radius: 0.002,
  });

  batch.commit(group, 'nightstand');
  return group;
}
