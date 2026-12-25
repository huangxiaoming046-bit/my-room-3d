// 押入れ衣柜（日式襖推拉门 + 天袋 + 半开露中段板/挂衣杆/衣服/收纳箱，参考 8.jpg）与床头柜

import { GeometryBatcher, createRNG } from './helpers.js';

export function buildOshiire(ctx, cfg) {
  const THREE = ctx.THREE;
  const group = new THREE.Group();
  group.name = 'casework_oshiire';

  const batch = new GeometryBatcher(ctx);
  const rng = createRNG(80804);

  const oc = cfg.oshiire;
  const { minX, maxX, minZ, maxZ, height, lowerTopY, tenbukuroBottomY, midShelfY } = oc;
  const depth = maxX - minX;         // 0.60
  const width = maxZ - minZ;         // 1.32
  const centerX = (minX + maxX) / 2; // 2.47
  const centerZ = (minZ + maxZ) / 2; // 3.69

  const frameT = 0.026;
  const thresholdH = 0.034;
  const topRailH = 0.036;

  // =========================================================================
  // 1. 押入れ外框与导轨（柚木棕：侧板 / 敷居底轨 / 鴨居中梁 / 顶轨 + 明亮米白内壁）
  // =========================================================================
  // 北侧外立板（z = 3.03，暴露在门洞南侧，需做精细实木收边）
  batch.addBox('wood_teak_brown', depth, height, frameT, {
    pos: [centerX, height / 2, minZ + frameT / 2],
    grain: 'y',
    radius: 0.004,
  });
  // 南侧贴墙立板（z = 4.35）
  batch.addBox('wood_teak_brown', depth, height, frameT, {
    pos: [centerX, height / 2, maxZ - frameT / 2],
    grain: 'y',
    radius: 0.004,
  });
  // 柜内东背板与内顶板（和纸/米白，打开门后内部通透不死黑）
  batch.addBox('lacquer_offwhite', 0.012, height - 0.04, width - frameT * 2, {
    pos: [maxX - 0.010, height / 2, centerZ],
    grain: 'y',
    radius: 0.002,
  });
  // 柜内底板
  batch.addBox('wood_golden_teak', depth - 0.07, thresholdH, width - frameT * 2, {
    pos: [minX + 0.065 + (depth - 0.07) / 2, thresholdH / 2, centerZ],
    grain: 'z',
    radius: 0.003,
  });

  // 下部敷居（底轨，y = 0 -> 0.034，前缘三条细凸棱形成双滑槽）
  batch.addBox('wood_teak_brown', 0.072, thresholdH, width - frameT * 2, {
    pos: [minX + 0.036, thresholdH / 2, centerZ],
    grain: 'z',
    radius: 0.003,
  });
  for (const gx of [0.008, 0.036, 0.064]) {
    batch.addBox('wood_teak_brown', 0.007, 0.008, width - frameT * 2, {
      pos: [minX + gx, thresholdH + 0.003, centerZ],
      grain: 'z',
      radius: 0.0015,
    });
  }

  // 鴨居横梁（y = 2.05 -> 2.10，分隔下部襖门与上部天袋，前后贯穿形成天袋底板）
  const transomH = tenbukuroBottomY - lowerTopY; // 0.05
  batch.addBox('wood_teak_brown', 0.078, transomH, width, {
    pos: [minX + 0.039, lowerTopY + transomH / 2, centerZ],
    grain: 'z',
    radius: 0.004,
  });
  batch.addBox('wood_golden_teak', depth - 0.078, 0.026, width - frameT * 2, {
    pos: [minX + 0.078 + (depth - 0.078) / 2, lowerTopY + 0.024, centerZ],
    grain: 'z',
    radius: 0.003,
  });

  // 顶部鸭居上轨（y = 2.714 -> 2.75）+ 完整顶板（俯瞰视角隐藏吊顶时衣柜顶部整洁封口）
  batch.addBox('wood_teak_brown', 0.078, topRailH, width, {
    pos: [minX + 0.039, height - topRailH / 2, centerZ],
    grain: 'z',
    radius: 0.003,
  });
  batch.addBox('wood_golden_teak', depth - 0.074, 0.024, width - frameT * 2, {
    pos: [minX + 0.074 + (depth - 0.074) / 2, height - 0.012, centerZ],
    grain: 'z',
    radius: 0.003,
  });

  // =========================================================================
  // 2. 襖（Fusuma）推拉门与天袋小推拉门（和纸 + 细柚木棕框 + 圆形凹拉手引手）
  // =========================================================================
  const addFusumaPanel = ({ x, yBottom, yTop, zMin, zMax, pullSide = -1, pullY = null, isSmall = false }) => {
    const pW = zMax - zMin;
    const pH = yTop - yBottom;
    const pMidY = (yBottom + yTop) / 2;
    const pMidZ = (zMin + zMax) / 2;
    const thick = isSmall ? 0.020 : 0.024;
    const border = isSmall ? 0.020 : 0.022;

    // 细柚木棕门框（参考 8.jpg 清晰利落的深色细木框）
    batch.addFrame('wood_teak_brown', pW, pH, thick, border, {
      pos: [x, pMidY, pMidZ],
      faceAxis: 'x',
      radius: 0.0025,
    });

    // 内嵌和纸门芯（略微内退 4mm，呈现手工贴裱立体感）
    batch.addBox('washi_paper', thick - 0.008, pH - border * 1.9, pW - border * 1.9, {
      pos: [x, pMidY, pMidZ],
      grain: 'y',
      uvScale: 1.2,
      radius: 0.001,
    });

    // 圆形凹拉手（引手 / hikite）：外侧朝 -X 的暗色金属/黑木圆环 + 内凹圆盘
    const hY = pullY !== null ? pullY : pMidY;
    const hZ = pullSide < 0 ? zMin + 0.085 : zMax - 0.085;
    const rOuter = isSmall ? 0.021 : 0.026;
    const faceX = x - (thick - 0.008) / 2;

    batch.addTorus('metal_black', rOuter, 0.004, 10, 22, {
      pos: [faceX - 0.001, hY, hZ],
      rot: [0, Math.PI / 2, 0],
    });
    batch.addCylinder('wood_teak_brown', rOuter - 0.003, rOuter - 0.003, 0.004, 20, {
      pos: [faceX + 0.001, hY, hZ],
      rot: [0, 0, Math.PI / 2],
    });
  };

  const innerMinZ = minZ + frameT;
  const innerMaxZ = maxZ - frameT;
  const innerW = innerMaxZ - innerMinZ; // 1.268
  const leafW = innerW * 0.515;         // 0.653（微搭接）
  const frontTrackX = minX + 0.022;
  const rearTrackX = minX + 0.050;

  // 下部两扇襖门（y: 0.032 -> 2.052）
  // 南扇（前轨）：闭合贴南端
  addFusumaPanel({
    x: frontTrackX,
    yBottom: thresholdH - 0.002,
    yTop: lowerTopY + 0.002,
    zMin: innerMaxZ - leafW,
    zMax: innerMaxZ,
    pullSide: 1,
    pullY: 0.96,
  });
  // 北扇（后轨）：向南半开推至 z = 3.52 -> 4.173，留出北侧 0.46m 宽敞开口露出柜内挂衣与收纳箱！
  const openGap = 0.46;
  addFusumaPanel({
    x: rearTrackX,
    yBottom: thresholdH - 0.002,
    yTop: lowerTopY + 0.002,
    zMin: innerMinZ + openGap,
    zMax: innerMinZ + openGap + leafW,
    pullSide: -1,
    pullY: 0.96,
  });

  // 上部天袋两扇小推拉门（y: 2.10 -> 2.716，拉手靠底部外角，参考 8.jpg）
  addFusumaPanel({
    x: frontTrackX,
    yBottom: tenbukuroBottomY - 0.001,
    yTop: height - topRailH + 0.002,
    zMin: innerMaxZ - leafW,
    zMax: innerMaxZ,
    pullSide: 1,
    pullY: tenbukuroBottomY + 0.11,
    isSmall: true,
  });
  addFusumaPanel({
    x: rearTrackX,
    yBottom: tenbukuroBottomY - 0.001,
    yTop: height - topRailH + 0.002,
    zMin: innerMinZ,
    zMax: innerMinZ + leafW,
    pullSide: -1,
    pullY: tenbukuroBottomY + 0.11,
    isSmall: true,
  });

  // =========================================================================
  // 3. 押入れ内部收纳（透过半开的北侧门洞清晰可见，高度还原 8.jpg）
  // =========================================================================
  const intMinX = minX + 0.075; // 2.245
  const intMaxX = maxX - 0.020; // 2.75
  const intDepth = intMaxX - intMinX; // 0.505
  const intMidX = (intMinX + intMaxX) / 2; // 2.497

  // 3a. 中段板（中段隔板 y = 0.85，前缘加厚木封边条，参考 8.jpg）
  batch.addBox('wood_golden_teak', intDepth, 0.028, innerW - 0.004, {
    pos: [intMidX, midShelfY - 0.014, centerZ],
    grain: 'z',
    radius: 0.004,
  });
  // 中段板前封边厚木档（52mm 高）
  batch.addBox('wood_teak_brown', 0.024, 0.052, innerW - 0.004, {
    pos: [intMinX + 0.012, midShelfY - 0.026, centerZ],
    grain: 'z',
    radius: 0.003,
  });

  // 3b. 镀铬挂衣架与挂衣杆（立于中段板上，占北侧至中段 z: 3.09 -> 3.86，开门正对可见！）
  const rodZ0 = innerMinZ + 0.04;
  const rodZ1 = innerMinZ + 0.82;
  const rodMidZ = (rodZ0 + rodZ1) / 2;
  const rodX = intMidX - 0.02; // 2.48
  const rodY = 1.84;

  // 挂衣杆横管
  batch.addCylinder('metal_chrome', 0.012, 0.012, rodZ1 - rodZ0, 14, {
    pos: [rodX, rodY, rodMidZ],
    rot: [Math.PI / 2, 0, 0],
  });
  // 两端竖直支撑管与底座横脚（参考 8.jpg 镀铬落地衣架结构）
  for (const rz of [rodZ0 + 0.015, rodZ1 - 0.015]) {
    batch.addCylinder('metal_chrome', 0.010, 0.010, rodY - midShelfY, 12, {
      pos: [rodX, (rodY + midShelfY) / 2, rz],
    });
    batch.addCylinder('metal_chrome', 0.009, 0.009, 0.34, 10, {
      pos: [rodX, midShelfY + 0.010, rz],
      rot: [0, 0, Math.PI / 2],
    });
  }

  // 3c. 悬挂的衣服（9 件日系棉麻衬衫/外套/针织衫，有肩部轮廓、自然垂坠与衣架）
  const garmentMats = [
    'fabric_linen_oat',
    'fabric_stripe_cream',
    'fabric_olive',
    'fabric_navy',
    'washi_paper',
    'fabric_stripe_olive',
    'fabric_honey',
    'fabric_linen_oat',
    'fabric_navy',
  ];
  const garmentCount = garmentMats.length;
  for (let i = 0; i < garmentCount; i++) {
    const gz = rodZ0 + 0.07 + i * ((rodZ1 - rodZ0 - 0.14) / (garmentCount - 1));
    const matKey = garmentMats[i];
    const gLen = 0.56 + rng() * 0.22;     // 衣长 56~78cm
    const gWidth = 0.34 + rng() * 0.06;   // 肩宽（沿 X）
    const gThick = 0.036 + rng() * 0.020; // 蓬松厚度（沿 Z）
    const gYaw = (rng() - 0.5) * 0.08;
    const shoulderY = rodY - 0.085;

    // 衣架挂钩与肩架
    batch.addTorus('metal_chrome', 0.018, 0.0028, 6, 12, {
      pos: [rodX, rodY + 0.004, gz],
      rot: [0, Math.PI / 2, 0],
      arc: Math.PI * 1.4,
    });
    batch.addBox('wood_golden_teak', gWidth * 0.88, 0.014, 0.010, {
      pos: [rodX, shoulderY + 0.022, gz],
      rot: [0, gYaw, 0],
      radius: 0.004,
    });

    // 衣服肩领部（圆润饱满）
    batch.addBox(matKey, gWidth, 0.11, gThick, {
      pos: [rodX, shoulderY - 0.035, gz],
      rot: [0, gYaw, 0],
      radius: 0.016,
      segments: 2,
    });
    // 衣服下摆垂坠段（略微展开并带自然褶皱感）
    batch.addBox(matKey, gWidth * 1.04, gLen - 0.09, gThick * 1.12, {
      pos: [rodX + (rng() - 0.5) * 0.015, shoulderY - 0.08 - (gLen - 0.09) / 2, gz],
      rot: [0, gYaw + (rng() - 0.5) * 0.05, (rng() - 0.5) * 0.03],
      radius: 0.015,
      segments: 2,
    });
  }

  // 辅助：日式 Bankers 档案收纳箱（白箱体 + 黑盖 + 标签框 + 椭圆抠手，参考 8.jpg）
  const addBankersBox = (x, yBottom, z, dBox = 0.42, hBox = 0.25, wBox = 0.34) => {
    // 白色纸箱主体
    batch.addBox('plastic_white', dBox, hBox - 0.012, wBox, {
      pos: [x, yBottom + (hBox - 0.012) / 2, z],
      radius: 0.005,
    });
    // 黑色套盖（略宽于箱体）
    batch.addBox('metal_black', dBox + 0.014, 0.044, wBox + 0.014, {
      pos: [x, yBottom + hBox - 0.020, z],
      radius: 0.005,
    });
    // 正面（朝 -X）顶部黑色标头带 + 椭圆手提抠槽 + 白色标签方框
    const frontX = x - dBox / 2 - 0.002;
    batch.addBox('metal_black', 0.004, 0.038, wBox - 0.012, {
      pos: [frontX, yBottom + hBox - 0.068, z],
      radius: 0.001,
    });
    batch.addBox('metal_black', 0.005, 0.022, 0.072, {
      pos: [frontX - 0.002, yBottom + hBox - 0.068, z],
      radius: 0.006,
    });
    batch.addBox('washi_paper', 0.004, 0.095, wBox * 0.62, {
      pos: [frontX, yBottom + hBox * 0.34, z],
      radius: 0.002,
    });
  };

  // 3d. 中段板上南侧堆叠的 3 个日式收纳箱 + 顶部藤编筐（参考 8.jpg 右侧）
  const boxZ = innerMaxZ - 0.20;
  addBankersBox(intMidX, midShelfY, boxZ, 0.42, 0.25, 0.35);
  addBankersBox(intMidX, midShelfY + 0.252, boxZ, 0.42, 0.25, 0.35);
  addBankersBox(intMidX, midShelfY + 0.504, boxZ, 0.42, 0.25, 0.35);
  // 最上方藤编筐
  batch.addBox('rattan_weave', 0.36, 0.16, 0.32, {
    pos: [intMidX, midShelfY + 0.756 + 0.08, boxZ],
    radius: 0.014,
  });

  // 中段板北侧挂衣下方叠放的折好毛衣/棉麻床品（开门一眼就能看到温暖层次）
  batch.addBox('fabric_linen_oat', 0.34, 0.075, 0.28, {
    pos: [intMidX, midShelfY + 0.038, innerMinZ + 0.20],
    radius: 0.016,
  });
  batch.addBox('fabric_olive', 0.32, 0.065, 0.26, {
    pos: [intMidX, midShelfY + 0.108, innerMinZ + 0.20],
    radius: 0.015,
  });

  // 3e. 下格（y = 0.034 -> 0.85）：开门正对可见收纳箱 + 芥末黄复古行李箱 + 藤编大篮（参考 8.jpg 底部）
  const floorY = thresholdH;
  // 北侧下格（开门正对位置 z ≈ 3.24）：叠放两个档案收纳箱
  addBankersBox(intMidX + 0.02, floorY, innerMinZ + 0.21, 0.42, 0.27, 0.36);
  addBankersBox(intMidX + 0.02, floorY + 0.272, innerMinZ + 0.21, 0.42, 0.27, 0.36);

  // 中段下格：蜂蜜色复古立式行李箱（带皮质束带与镀铬扣件，参考 8.jpg 黄色拉杆箱）
  const scX = intMidX;
  const scZ = innerMinZ + 0.62;
  batch.addBox('wood_honey', 0.24, 0.54, 0.37, {
    pos: [scX, floorY + 0.27, scZ],
    rot: [0, 0.12, 0],
    radius: 0.024,
  });
  batch.addBox('leather_tan', 0.246, 0.545, 0.030, {
    pos: [scX, floorY + 0.27, scZ - 0.08],
    rot: [0, 0.12, 0],
    radius: 0.004,
  });
  batch.addBox('leather_tan', 0.246, 0.545, 0.030, {
    pos: [scX, floorY + 0.27, scZ + 0.08],
    rot: [0, 0.12, 0],
    radius: 0.004,
  });
  batch.addBox('metal_black', 0.04, 0.055, 0.12, {
    pos: [scX, floorY + 0.565, scZ],
    rot: [0, 0.12, 0],
    radius: 0.008,
  });
  batch.addBox('metal_chrome', 0.010, 0.022, 0.040, {
    pos: [scX - 0.122, floorY + 0.44, scZ - 0.08],
    rot: [0, 0.12, 0],
    radius: 0.003,
  });

  // 南侧下格：大号藤编收纳筐 + 叠放收纳箱
  addBankersBox(intMidX, floorY, boxZ, 0.42, 0.28, 0.36);
  batch.addBox('rattan_weave', 0.40, 0.26, 0.35, {
    pos: [intMidX, floorY + 0.282 + 0.13, boxZ],
    radius: 0.016,
  });

  batch.commit(group, 'oshiire');
  return group;
}

// 床头柜（东墙 x: 2.33 -> 2.77, z: 1.62 -> 2.02, 高 0.50，柚木棕带单抽屉 + 开放格 + 收分腿）
export function buildNightstand(ctx, cfg, bookCollector) {
  const THREE = ctx.THREE;
  const group = new THREE.Group();
  group.name = 'casework_nightstand';

  const batch = new GeometryBatcher(ctx);
  const rng = createRNG(90905);

  const ns = cfg.nightstand;
  const { minX, maxX, minZ, maxZ, height } = ns;
  const depth = maxX - minX;         // 0.44（沿 X，靠东墙）
  const width = maxZ - minZ;         // 0.40（沿 Z）
  const centerX = (minX + maxX) / 2; // 2.55
  const centerZ = (minZ + maxZ) / 2; // 1.82

  const legH = 0.16;
  const boardT = 0.020;
  const boxBottomY = legH;
  const boxH = height - legH; // 0.34
  const boxMidY = boxBottomY + boxH / 2;

  // 4 条细收分木腿（y = 0 -> 0.16）
  for (const dx of [-depth / 2 + 0.045, depth / 2 - 0.045]) {
    for (const dz of [-width / 2 + 0.045, width / 2 - 0.045]) {
      batch.addCylinder('wood_teak_brown', 0.017, 0.011, legH, 14, {
        pos: [centerX + dx, legH / 2, centerZ + dz],
      });
      batch.addCylinder('metal_black', 0.0115, 0.012, 0.008, 12, {
        pos: [centerX + dx, 0.004, centerZ + dz],
      });
    }
  }

  // 顶板（顶面精确 y = 0.50，供 softgoods 放床头蘑菇灯）
  batch.addBox('wood_teak_brown', depth, boardT, width, {
    pos: [centerX, height - boardT / 2, centerZ],
    grain: 'z',
    radius: 0.005,
  });

  // 底板（y = 0.16 -> 0.18）
  batch.addBox('wood_teak_brown', depth - 0.008, boardT, width, {
    pos: [centerX, boxBottomY + boardT / 2, centerZ],
    grain: 'z',
    radius: 0.004,
  });

  // 左右侧板（北/南）与背板（贴东墙）
  const sideH = boxH - boardT * 2;
  for (const side of [-1, 1]) {
    batch.addBox('wood_teak_brown', depth - 0.008, sideH, boardT, {
      pos: [centerX, boxMidY, centerZ + side * (width / 2 - boardT / 2)],
      grain: 'y',
      radius: 0.004,
    });
  }
  batch.addBox('wood_teak_brown', 0.014, sideH, width - boardT * 2, {
    pos: [maxX - 0.012, boxMidY, centerZ],
    grain: 'z',
    radius: 0.003,
  });

  // 中间抽屉底隔板（划分上层抽屉 y: 0.335 -> 0.48 与下层开放格 y: 0.18 -> 0.32）
  const midDivY = 0.328;
  batch.addBox('wood_teak_brown', depth - 0.024, 0.016, width - boardT * 2, {
    pos: [centerX + 0.004, midDivY, centerZ],
    grain: 'z',
    radius: 0.003,
  });

  // 上层单抽屉面板（朝 -X 面向房间，带细腻圆木拉手）
  const drawerH = height - boardT - midDivY - 0.014; // ~0.138
  const drawerY = midDivY + 0.008 + drawerH / 2;
  batch.addBox('wood_teak_brown', 0.020, drawerH, width - boardT * 2 - 0.006, {
    pos: [minX + 0.014, drawerY, centerZ],
    grain: 'z',
    radius: 0.004,
  });
  // 极简胡桃/黄铜感圆形小拉手（使用 wood_honey + metal_black 垫圈）
  batch.addCylinder('metal_black', 0.006, 0.006, 0.010, 12, {
    pos: [minX + 0.002, drawerY, centerZ],
    rot: [0, 0, Math.PI / 2],
  });
  batch.addCylinder('wood_honey', 0.013, 0.011, 0.012, 16, {
    pos: [minX - 0.006, drawerY, centerZ],
    rot: [0, 0, Math.PI / 2],
  });

  // 下层开放格塞 2 本睡前读物（书脊朝 -X）
  if (bookCollector) {
    bookCollector.addHorizontalStack({
      x: centerX - 0.04,
      yBottom: boxBottomY + boardT,
      z: centerZ,
      count: 2,
      baseLength: 0.21,
      baseDepth: 0.15,
      yaw: -Math.PI * 0.5,
      rng,
    });
  }

  batch.commit(group, 'nightstand');
  return group;
}
