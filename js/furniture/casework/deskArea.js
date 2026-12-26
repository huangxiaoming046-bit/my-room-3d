// 书桌区：柚木棕实木书桌 + 显示器与挂灯 + 键鼠/桌垫/笔记本/书堆/小抽屉塔/格子柜
//         + 洞洞板（耳机/小物）+ 两条柚木层板 + 绿色万年历板 + 黑框画 + 镀铬扶手椅（参考 2.png / 3.png）

import { GeometryBatcher, cloneEmissiveMat, createRNG } from './helpers.js';

export function buildDeskArea(ctx, cfg, bookCollector) {
  const THREE = ctx.THREE;
  const group = new THREE.Group();
  group.name = 'casework_deskArea';

  const batch = new GeometryBatcher(ctx);
  const rng = createRNG(20303);

  const desk = cfg.desk;
  const { minX, maxX, minZ, maxZ, height, topThickness } = desk;
  const deskW = maxX - minX;         // 1.85
  const deskD = maxZ - minZ;         // 0.62
  const deskCenterX = (minX + maxX) / 2; // 0.925
  const deskCenterZ = (minZ + maxZ) / 2; // 4.04

  // =========================================================================
  // 1. 柚木棕实木书桌（桌面 y=0.74，35mm 厚实木 + 双前抽屉 + 收分桌腿）
  // =========================================================================
  // 实木桌面（35mm 厚，5mm 倒角）
  batch.addBox('wood_teak_brown', deskW, topThickness, deskD, {
    pos: [deskCenterX, height - topThickness / 2, deskCenterZ],
    grain: 'x',
    radius: 0.0055,
  });

  // 桌下抽屉围箱（y = 0.605 -> 0.705，宽 1.77m，退后桌面边缘 18mm）
  const apronH = 0.098;
  const apronY = height - topThickness - apronH / 2;
  const apronD = deskD - 0.05;
  batch.addBox('wood_teak_brown', deskW - 0.06, apronH, apronD, {
    pos: [deskCenterX, apronY, deskCenterZ + 0.012],
    grain: 'x',
    radius: 0.004,
  });

  // 两个前抽屉面板（朝 -Z 面向椅位，带细阴影缝与极简隐藏抠槽）
  const drawerW = (deskW - 0.14) / 2;
  for (let i = 0; i < 2; i++) {
    const dx = minX + 0.065 + drawerW / 2 + i * (drawerW + 0.012);
    batch.addBox('wood_teak_brown', drawerW, apronH - 0.012, 0.018, {
      pos: [dx, apronY, minZ + 0.028],
      grain: 'x',
      radius: 0.0035,
    });
    // 抽屉下沿细拉手条
    batch.addBox('metal_black', 0.11, 0.007, 0.008, {
      pos: [dx, apronY - 0.026, minZ + 0.017],
      grain: 'x',
      radius: 0.002,
    });
  }

  // 4 条实木收分桌腿（上粗 46mm -> 下细 26mm，略带日式古典微收分）
  const legH = height - topThickness;
  const legPositions = [
    [minX + 0.055, minZ + 0.055],
    [maxX - 0.055, minZ + 0.055],
    [minX + 0.055, maxZ - 0.055],
    [maxX - 0.055, maxZ - 0.055],
  ];
  for (const [lx, lz] of legPositions) {
    batch.addCylinder('wood_teak_brown', 0.023, 0.014, legH, 16, {
      pos: [lx, legH / 2, lz],
    });
    // 底部防滑黑脚垫
    batch.addCylinder('metal_black', 0.0145, 0.015, 0.010, 14, {
      pos: [lx, 0.005, lz],
    });
  }

  // 桌下左侧深铁灰哑光矮机箱/旧杉木收纳箱（V2 移除扎眼纯白塑料方块，靠西端 x=0.14..0.44 不挡 x=0.90 椅位）
  batch.addBox('metal_black', 0.30, 0.44, 0.42, {
    pos: [0.28, 0.235, 4.06],
    radius: 0.008,
  });
  batch.addBox('wood_aged_cedar', 0.28, 0.018, 0.40, {
    pos: [0.28, 0.464, 4.06],
    grain: 'z',
    radius: 0.004,
  });
  for (const cx of [0.17, 0.39]) {
    for (const cz of [3.89, 4.23]) {
      batch.addCylinder('metal_black', 0.012, 0.012, 0.015, 10, {
        pos: [cx, 0.0075, cz],
      });
    }
  }

  // =========================================================================
  // 2. 桌面物件（y = 0.74；用户坐于 x≈0.90, z≈3.45 朝 +Z 看）
  //    注意右手规则：面向 +Z 时，右手在 -X（西侧），左手在 +X（东侧）
  // =========================================================================
  const topY = height;
  const monX = 0.84; // 居中对准洞洞板（0.45..1.21 中心 0.83）与椅位

  // 2a. 黑色皮革桌垫
  batch.addBox('metal_black', 0.82, 0.004, 0.40, {
    pos: [monX - 0.04, topY + 0.002, 3.97],
    radius: 0.002,
  });

  // 2b. 木质显示器增高架（下层收纳笔记本）
  const riserW = 0.52;
  const riserH = 0.068;
  const riserD = 0.21;
  const riserZ = 4.18;
  batch.addBox('wood_teak_brown', riserW, 0.016, riserD, {
    pos: [monX, topY + riserH - 0.008, riserZ],
    grain: 'x',
    radius: 0.003,
  });
  for (const side of [-1, 1]) {
    batch.addBox('wood_teak_brown', 0.016, riserH - 0.016, riserD - 0.01, {
      pos: [monX + side * (riserW / 2 - 0.014), topY + (riserH - 0.016) / 2, riserZ],
      grain: 'y',
      radius: 0.003,
    });
  }
  // 增高架下方塞两本扁平笔记本
  batch.addBox('washi_paper', 0.21, 0.016, 0.16, {
    pos: [monX + 0.08, topY + 0.012, riserZ - 0.01],
    radius: 0.003,
  });
  batch.addBox('fabric_olive', 0.21, 0.014, 0.16, {
    pos: [monX + 0.08, topY + 0.027, riserZ - 0.01],
    radius: 0.003,
  });
  // 增高架左前小桌面电子钟（参考 2.png）
  batch.addBox('plastic_white', 0.082, 0.050, 0.036, {
    pos: [monX + 0.23, topY + riserH + 0.025, riserZ - 0.05],
    rot: [0, -0.18, 0],
    radius: 0.006,
  });
  batch.addBox('screen_black', 0.068, 0.036, 0.004, {
    pos: [monX + 0.227, topY + riserH + 0.025, riserZ - 0.067],
    rot: [0, -0.18, 0],
    radius: 0.002,
  });

  // 2c. 27 寸显示器 + 屏幕挂灯（锚点 deskLamp）
  const monBaseY = topY + riserH;
  const monW = 0.61;
  const monH = 0.355;
  const monCenterY = monBaseY + 0.265; // 底边 y≈0.895, 顶边 y≈1.25
  const monZ = 4.20;

  // 显示器底座 + 支撑柱
  batch.addBox('metal_black', 0.20, 0.008, 0.15, {
    pos: [monX, monBaseY + 0.004, monZ],
    radius: 0.003,
  });
  batch.addBox('metal_black', 0.048, 0.26, 0.024, {
    pos: [monX, monBaseY + 0.135, monZ + 0.03],
    radius: 0.004,
  });
  // 显示器机身与极窄边框（面向 -Z）
  batch.addBox('metal_black', monW, monH, 0.020, {
    pos: [monX, monCenterY, monZ],
    radius: 0.004,
  });
  batch.addBox('screen_black', monW - 0.016, monH - 0.024, 0.003, {
    pos: [monX, monCenterY + 0.003, monZ - 0.010],
    radius: 0.001,
  });

  // 显示器挂灯（BenQ ScreenBar 风格：夹在显示器顶中，含发光灯条与 deskLamp 锚点）
  const barY = monCenterY + monH / 2 + 0.012;
  const barZ = monZ - 0.024;
  // 配重夹具
  batch.addBox('metal_black', 0.064, 0.032, 0.068, {
    pos: [monX, barY - 0.004, monZ + 0.005],
    radius: 0.005,
  });
  // 圆柱灯管外壳
  batch.addCylinder('metal_black', 0.011, 0.011, 0.44, 16, {
    pos: [monX, barY, barZ],
    rot: [0, 0, Math.PI / 2],
  });
  // 挂灯底部 3000K 发光灯带（独立 Mesh，登记 emissive）
  const deskLampMat = cloneEmissiveMat(ctx, 'ceramic_white', 0xffe2b0, 0.0);
  const lampStrip = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.004, 0.010), deskLampMat);
  lampStrip.name = 'desk_lamp_strip';
  lampStrip.position.set(monX, barY - 0.010, barZ);
  group.add(lampStrip);

  const deskLampAnchor = new THREE.Object3D();
  deskLampAnchor.name = 'anchor_deskLamp';
  deskLampAnchor.position.set(monX, barY - 0.022, barZ - 0.015);
  group.add(deskLampAnchor);
  if (typeof ctx.addAnchor === 'function') {
    ctx.addAnchor('deskLamp', deskLampAnchor);
  }
  if (typeof ctx.addEmissive === 'function') {
    ctx.addEmissive('deskLamp', deskLampMat, { day: 0.0, dusk: 0.5, night: 2.4 });
  }

  // 2d. 机械键盘 + 柚木手托 + 人体工学鼠标（鼠标在右手边 = -X 侧）
  const kbZ = 3.93;
  // 机械键盘底壳
  batch.addBox('metal_black', 0.33, 0.020, 0.125, {
    pos: [monX, topY + 0.014, kbZ],
    rot: [-0.07, 0, 0],
    radius: 0.004,
  });
  // 键帽区块（米白主区 + 深色功能区，简练清晰不炸面数）
  batch.addBox('lacquer_offwhite', 0.25, 0.009, 0.095, {
    pos: [monX + 0.022, topY + 0.026, kbZ],
    rot: [-0.07, 0, 0],
    radius: 0.0025,
  });
  batch.addBox('fabric_olive', 0.052, 0.009, 0.095, {
    pos: [monX - 0.132, topY + 0.026, kbZ],
    rot: [-0.07, 0, 0],
    radius: 0.0025,
  });
  // 实木腕托
  batch.addBox('wood_golden_teak', 0.33, 0.016, 0.075, {
    pos: [monX, topY + 0.011, kbZ - 0.105],
    grain: 'x',
    radius: 0.005,
  });
  // 鼠标（右手侧 x = monX - 0.27）
  batch.addSphere('lacquer_offwhite', 0.055, 16, 12, {
    pos: [monX - 0.26, topY + 0.014, kbZ - 0.01],
    scale: [0.62, 0.42, 1.05],
    thetaStart: 0,
    thetaLength: Math.PI * 0.55,
  });
  batch.addCylinder('metal_black', 0.005, 0.005, 0.008, 10, {
    pos: [monX - 0.26, topY + 0.026, kbZ + 0.022],
    rot: [0, 0, Math.PI / 2],
  });

  // 2e. 桌面陶土马克杯 + 笔记本电脑（参考 2.png 靠左/东侧展开）
  // 马克杯
  batch.addCylinder('ceramic_white', 0.036, 0.032, 0.088, 18, {
    pos: [monX + 0.36, topY + 0.044, 3.92],
  });
  batch.addTorus('ceramic_white', 0.022, 0.005, 8, 16, {
    pos: [monX + 0.396, topY + 0.046, 3.92],
  });

  // 展开的笔记本电脑（位于 x ≈ 1.42, z ≈ 3.88，斜向朝向椅位）
  {
    const lx = 1.42;
    const lz = 3.88;
    const yaw = -0.32;
    const baseM = new THREE.Matrix4().compose(
      new THREE.Vector3(lx, topY + 0.006, lz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)),
      new THREE.Vector3(1, 1, 1)
    );
    const addLap = (matKey, w, h, d, px, py, pz, rx = 0) => {
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(px, py, pz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, 0, 0)),
        new THREE.Vector3(1, 1, 1)
      );
      m.premultiply(baseM);
      batch.addBox(matKey, w, h, d, { matrix: m, radius: 0.003, uvOffset: false });
    };
    // 铝灰机身底盘 + 黑色键盘区
    addLap('metal_chrome', 0.31, 0.011, 0.215, 0, 0, 0);
    addLap('metal_black', 0.26, 0.004, 0.095, 0, 0.006, 0.022);
    // 打开的屏幕（后倾 108°）
    addLap('metal_chrome', 0.31, 0.205, 0.006, 0, 0.102, 0.135, 0.30);
    addLap('screen_black', 0.295, 0.188, 0.003, 0, 0.102, 0.132, 0.30);
  }

  // 2f. 桌面书堆（西端 x ≈ 0.22 与东前角 x ≈ 1.66，通过 BookCollector 合批）
  if (bookCollector) {
    bookCollector.addHorizontalStack({
      x: 0.20,
      yBottom: topY,
      z: 3.98,
      count: 4,
      baseLength: 0.24,
      baseDepth: 0.18,
      yaw: 0.12,
      rng,
    });
    bookCollector.addHorizontalStack({
      x: 1.44,
      yBottom: topY,
      z: 3.87,
      count: 3,
      baseLength: 0.22,
      baseDepth: 0.16,
      yaw: -0.18,
      rng,
    });
  }

  // 2g. 书桌东端（适配 1.60m 书桌，靠南墙 x=1.06..1.59）：格子柜 + 小抽屉塔 + 复古小音箱 + 相机
  {
    const orgZ = 4.21;
    const orgD = 0.24;

    // 3×3 实木格子柜（x = 1.06 -> 1.29，高 0.26）
    const gx0 = 1.06;
    const gw = 0.23;
    const gh = 0.26;
    const gxMid = gx0 + gw / 2;
    const gt = 0.012;
    // 外框
    batch.addBox('wood_golden_teak', gw, gt, orgD, { pos: [gxMid, topY + gt / 2, orgZ], grain: 'x', radius: 0.003 });
    batch.addBox('wood_golden_teak', gw, gt, orgD, { pos: [gxMid, topY + gh - gt / 2, orgZ], grain: 'x', radius: 0.003 });
    batch.addBox('wood_golden_teak', gt, gh, orgD, { pos: [gx0 + gt / 2, topY + gh / 2, orgZ], grain: 'y', radius: 0.003 });
    batch.addBox('wood_golden_teak', gt, gh, orgD, { pos: [gx0 + gw - gt / 2, topY + gh / 2, orgZ], grain: 'y', radius: 0.003 });
    batch.addBox('wood_golden_teak', gw, gh, 0.008, { pos: [gxMid, topY + gh / 2, orgZ + orgD / 2 - 0.004], grain: 'x', radius: 0.002 });
    // 内部 2 横 2 竖隔板组成 9 宫格
    for (let k = 1; k <= 2; k++) {
      batch.addBox('wood_golden_teak', gw - gt * 2, 0.009, orgD - 0.012, {
        pos: [gxMid, topY + (gh / 3) * k, orgZ - 0.002],
        grain: 'x',
        radius: 0.002,
      });
      batch.addBox('wood_golden_teak', 0.009, gh - gt * 2, orgD - 0.012, {
        pos: [gx0 + (gw / 3) * k, topY + gh / 2, orgZ - 0.002],
        grain: 'y',
        radius: 0.002,
      });
    }

    // 格子柜顶部：复古 Marshall 风格小音箱（墨绿/黑皮箱体 + 金色控制条）
    batch.addBox('metal_black', 0.16, 0.11, 0.10, {
      pos: [gxMid + 0.01, topY + gh + 0.055, orgZ],
      radius: 0.007,
    });
    batch.addBox('fabric_olive', 0.145, 0.085, 0.006, {
      pos: [gxMid + 0.01, topY + gh + 0.052, orgZ - 0.050],
      radius: 0.002,
    });
    batch.addBox('wood_honey', 0.145, 0.012, 0.016, {
      pos: [gxMid + 0.01, topY + gh + 0.108, orgZ - 0.036],
      radius: 0.002,
    });

    // 5 层实木小抽屉塔（x = 1.31 -> 1.59，高 0.34）
    const tx0 = 1.31;
    const tw = 0.28;
    const th = 0.34;
    const txMid = tx0 + tw / 2;
    batch.addBox('wood_golden_teak', tw, th, orgD, {
      pos: [txMid, topY + th / 2, orgZ],
      grain: 'y',
      radius: 0.004,
    });
    // 5 层抽屉面板（带扣槽）
    const dCount = 5;
    const singleDH = (th - 0.036) / dCount;
    for (let i = 0; i < dCount; i++) {
      const dy = topY + 0.018 + singleDH * (i + 0.5);
      batch.addBox('wood_golden_teak', tw - 0.022, singleDH - 0.005, 0.014, {
        pos: [txMid, dy, orgZ - orgD / 2 - 0.004],
        grain: 'x',
        radius: 0.003,
      });
      batch.addBox('metal_black', 0.044, 0.008, 0.006, {
        pos: [txMid, dy + 0.005, orgZ - orgD / 2 - 0.011],
        radius: 0.002,
      });
    }

    // 抽屉塔顶部：小木盒 + 复古微单相机（参考 2.png 右上）
    batch.addBox('wood_teak_brown', 0.095, 0.048, 0.075, {
      pos: [tx0 + 0.075, topY + th + 0.024, orgZ],
      radius: 0.004,
    });
    // 微单相机
    const camX = tx0 + 0.22;
    batch.addBox('metal_black', 0.11, 0.068, 0.052, {
      pos: [camX, topY + th + 0.034, orgZ - 0.01],
      rot: [0, 0.22, 0],
      radius: 0.006,
    });
    batch.addCylinder('metal_black', 0.025, 0.026, 0.040, 16, {
      pos: [camX - 0.006, topY + th + 0.032, orgZ - 0.048],
      rot: [Math.PI / 2, 0, -0.22],
    });
    batch.addTorus('metal_chrome', 0.025, 0.003, 8, 18, {
      pos: [camX - 0.010, topY + th + 0.032, orgZ - 0.066],
      rot: [0, 0.22, 0],
    });
  }

  // =========================================================================
  // 3. 桌上南墙收纳（z = 4.35，朝 -Z）：洞洞板 + 两条柚木层板 + 绿色万年历 + 黑框画
  // =========================================================================
  const wallZ = maxZ; // 4.35

  // 3a. 米白洞洞板（x: 0.45 -> 1.21, y: 1.05 -> 1.61）
  {
    const pb = cfg.deskWall.pegboard;
    const pbW = pb.maxX - pb.minX; // 0.76
    const pbH = pb.maxY - pb.minY; // 0.56
    const pbX = (pb.minX + pb.maxX) / 2; // 0.83
    const pbY = (pb.minY + pb.maxY) / 2; // 1.33
    const pbZ = wallZ - 0.016;

    // 墙面离缝支脚（4 角）
    for (const sx of [-pbW / 2 + 0.05, pbW / 2 - 0.05]) {
      for (const sy of [-pbH / 2 + 0.05, pbH / 2 - 0.05]) {
        batch.addCylinder('metal_chrome', 0.006, 0.006, 0.012, 10, {
          pos: [pbX + sx, pbY + sy, wallZ - 0.006],
          rot: [Math.PI / 2, 0, 0],
        });
      }
    }

    // 洞洞板主体（使用 pegboard_offwhite 材质，由 materials 提供孔洞贴图）
    batch.addBox('pegboard_offwhite', pbW, pbH, 0.008, {
      pos: [pbX, pbY, pbZ],
      grain: 'x',
      uvScale: 1,
      uvOffset: false,
      radius: 0.003,
    });

    // 洞洞板上挂头戴式耳机（右侧靠西，参考 2.png）
    const hx = pb.minX + 0.16;
    const hy = pb.maxY - 0.14;
    const hz = pbZ - 0.038;
    // 挂钩
    batch.addCylinder('metal_chrome', 0.004, 0.004, 0.042, 8, {
      pos: [hx, hy + 0.075, pbZ - 0.022],
      rot: [Math.PI / 2, 0, 0],
    });
    // 耳机头梁（弧形弯管）
    batch.addTorus('metal_black', 0.068, 0.010, 10, 22, {
      pos: [hx, hy + 0.008, hz],
      arc: Math.PI,
    });
    // 左右耳罩（圆润垫圈 + 金属调节杆）
    for (const side of [-1, 1]) {
      batch.addCylinder('metal_black', 0.036, 0.036, 0.026, 18, {
        pos: [hx + side * 0.056, hy - 0.028, hz],
        rot: [0, 0, Math.PI / 2],
      });
      batch.addCylinder('leather_tan', 0.033, 0.033, 0.012, 16, {
        pos: [hx + side * 0.042, hy - 0.028, hz],
        rot: [0, 0, Math.PI / 2],
      });
    }

    // 中上复古小置物搁板（补齐洞洞板中左留白，参考 2.png / 3.png）
    batch.addBox('wood_golden_teak', 0.24, 0.012, 0.074, {
      pos: [pbX + 0.01, pbY + 0.04, pbZ - 0.040],
      grain: 'x',
      radius: 0.003,
    });
    // 搁板上放迷你拍立得/木质小摆件 + 陶瓷小杯
    batch.addBox('ceramic_white', 0.058, 0.064, 0.038, {
      pos: [pbX - 0.04, pbY + 0.078, pbZ - 0.042],
      radius: 0.006,
    });
    batch.addCylinder('metal_black', 0.014, 0.014, 0.012, 14, {
      pos: [pbX - 0.04, pbY + 0.076, pbZ - 0.062],
      rot: [Math.PI / 2, 0, 0],
    });
    batch.addBox('wood_honey', 0.088, 0.046, 0.010, {
      pos: [pbX + 0.065, pbY + 0.070, pbZ - 0.032],
      radius: 0.003,
    });

    // 洞洞板下沿长置物搁板 + 复古标牌 + 迷你黑框画 + 云朵小物（参考 2.png / 3.png）
    batch.addBox('wood_golden_teak', 0.56, 0.012, 0.078, {
      pos: [pbX + 0.04, pb.minY + 0.085, pbZ - 0.042],
      grain: 'x',
      radius: 0.003,
    });
    // 标志性蜂蜜黄复古标牌（Parks 牌风格，左/西侧）
    batch.addBox('wood_honey', 0.135, 0.068, 0.009, {
      pos: [pbX - 0.13, pb.minY + 0.125, pbZ - 0.034],
      radius: 0.003,
    });
    batch.addBox('metal_black', 0.095, 0.016, 0.003, {
      pos: [pbX - 0.13, pb.minY + 0.125, pbZ - 0.039],
      radius: 0.001,
    });
    // 白色云朵公仔
    batch.addSphere('ceramic_white', 0.026, 12, 10, { pos: [pbX + 0.02, pb.minY + 0.115, pbZ - 0.042] });
    batch.addSphere('ceramic_white', 0.020, 12, 10, { pos: [pbX + 0.042, pb.minY + 0.111, pbZ - 0.042] });
    batch.addSphere('ceramic_white', 0.020, 12, 10, { pos: [pbX - 0.002, pb.minY + 0.111, pbZ - 0.042] });
    // 洞洞板小黑框插画卡（左/东侧，高于显示器顶边清晰可见）
    batch.addFrame('metal_black', 0.105, 0.135, 0.012, 0.010, {
      pos: [pbX + 0.18, pb.minY + 0.158, pbZ - 0.028],
      faceAxis: 'z',
    });
    batch.addBox('washi_paper', 0.085, 0.115, 0.004, {
      pos: [pbX + 0.18, pb.minY + 0.158, pbZ - 0.024],
      radius: 0.001,
    });
    batch.addSphere('fabric_olive', 0.022, 10, 8, {
      pos: [pbX + 0.18, pb.minY + 0.162, pbZ - 0.027],
      scale: [1.0, 1.2, 0.15],
    });

    // 左上（东侧）白色挂式笔筒 + 铅笔 + 挂钩便签牌
    const cupX = pb.maxX - 0.14;
    const cupY = pb.maxY - 0.13;
    batch.addBox('plastic_white', 0.072, 0.092, 0.056, {
      pos: [cupX, cupY, pbZ - 0.032],
      radius: 0.005,
    });
    for (let p = 0; p < 4; p++) {
      batch.addCylinder(p % 2 === 0 ? 'wood_honey' : 'metal_black', 0.0035, 0.0035, 0.12, 8, {
        pos: [cupX - 0.018 + p * 0.012, cupY + 0.048, pbZ - 0.032],
        rot: [0.06, 0, (p - 1.5) * 0.10],
      });
    }
    // 笔筒下方悬挂复古皮革小卡袋 / 便签夹（填补洞洞板左中空白）
    batch.addBox('leather_tan', 0.095, 0.115, 0.012, {
      pos: [cupX, pbY - 0.02, pbZ - 0.016],
      radius: 0.004,
    });
    batch.addBox('washi_paper', 0.076, 0.088, 0.004, {
      pos: [cupX, pbY + 0.005, pbZ - 0.022],
      radius: 0.001,
    });
    batch.addCylinder('metal_chrome', 0.007, 0.007, 0.010, 10, {
      pos: [cupX, pbY + 0.054, pbZ - 0.020],
      rot: [Math.PI / 2, 0, 0],
    });

    // 镀铬挂篮（耳机下方）
    batch.addFrame('metal_chrome', 0.18, 0.065, 0.055, 0.005, {
      pos: [pb.minX + 0.17, pbY - 0.03, pbZ - 0.032],
      faceAxis: 'z',
    });
  }

  // 3b. 绿色万年历板（x: 1.27 -> 1.61, y: 1.16 -> 1.64，参考 2.png / 3.png）
  {
    const cal = cfg.deskWall.calendar;
    const cw = cal.maxX - cal.minX; // 0.34
    const ch = cal.maxY - cal.minY; // 0.48
    const cx = (cal.minX + cal.maxX) / 2;
    const cy = (cal.minY + cal.maxY) / 2;
    const cz = wallZ - 0.012;

    // 深绿板体（用 5.5 节 plant_leaf 绿色材质）
    batch.addBox('plant_leaf', cw, ch, 0.012, {
      pos: [cx, cy, cz],
      radius: 0.003,
    });
    // 细黑背衬阴影边
    batch.addBox('metal_black', cw - 0.016, ch - 0.016, 0.008, {
      pos: [cx, cy, wallZ - 0.004],
      radius: 0.002,
    });

    // 7 列 × 5 行极简米白日期圆点（复刻经典万年历网格视觉）
    const cols = 7;
    const rows = 5;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (r === 4 && c > 2) continue; // 31 天
        const dx = cal.minX + 0.036 + c * ((cw - 0.072) / (cols - 1));
        const dy = cal.maxY - 0.055 - r * 0.052;
        batch.addBox('lacquer_offwhite', 0.012, 0.014, 0.003, {
          pos: [dx, dy, cz - 0.007],
          radius: 0.001,
        });
      }
    }
    // 底部月份排（2 行小横条）
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 6; c++) {
        const dx = cal.minX + 0.040 + c * ((cw - 0.080) / 5);
        const dy = cal.minY + 0.11 - r * 0.042;
        batch.addBox('lacquer_offwhite', 0.022, 0.009, 0.003, {
          pos: [dx, dy, cz - 0.007],
          radius: 0.001,
        });
      }
    }
    // 3 个标志性白色磁吸圆环（圈出当日日期/月份/星期）
    const rings = [
      [cal.minX + 0.036 + 2 * ((cw - 0.072) / 6), cal.maxY - 0.055 - 2 * 0.052],
      [cal.minX + 0.040 + 4 * ((cw - 0.080) / 5), cal.minY + 0.11],
      [cal.minX + 0.040 + 1 * ((cw - 0.080) / 5), cal.minY + 0.068],
    ];
    for (const [rx, ry] of rings) {
      batch.addTorus('ceramic_white', 0.018, 0.0035, 8, 18, {
        pos: [rx, ry, cz - 0.009],
      });
    }
  }

  // 3c. 黑框画（x: 1.65 -> 1.97, y: 1.26 -> 1.58，参考 2.png 方形奈良美智风格黑框画）
  {
    const fa = cfg.deskWall.frameArt;
    const fw = fa.maxX - fa.minX; // 0.32
    const fh = fa.maxY - fa.minY; // 0.32
    const fx = (fa.minX + fa.maxX) / 2;
    const fy = (fa.minY + fa.maxY) / 2;
    const fz = wallZ - 0.015;

    // 宽边哑光黑画框（背面略嵌入墙面 4mm 防微缝）
    batch.addFrame('metal_black', fw, fh, 0.028, 0.026, {
      pos: [fx, fy, wallZ - 0.011],
      faceAxis: 'z',
      radius: 0.003,
    });
    // 深色哑光内卡纸底（使用深海蓝/炭棕哑光材质，避免高光金属反灰白像镜子）
    batch.addBox('fabric_navy', fw - 0.044, fh - 0.044, 0.006, {
      pos: [fx, fy, fz + 0.005],
      radius: 0.001,
    });
    // 中央暖色小画芯（参考 2.png 方形奈良美智风格人物构图）
    batch.addBox('wood_honey', 0.122, 0.142, 0.004, {
      pos: [fx, fy, fz + 0.001],
      radius: 0.002,
    });
    batch.addSphere('washi_paper', 0.038, 14, 10, {
      pos: [fx, fy + 0.002, fz - 0.002],
      scale: [1.02, 1.12, 0.12],
    });
    batch.addBox('wood_teak_brown', 0.076, 0.038, 0.004, {
      pos: [fx, fy + 0.036, fz - 0.004],
      radius: 0.004,
    });
    batch.addBox('fabric_olive', 0.048, 0.026, 0.004, {
      pos: [fx, fy - 0.046, fz - 0.003],
      radius: 0.003,
    });
    for (const side of [-1, 1]) {
      batch.addSphere('metal_black', 0.0045, 8, 8, {
        pos: [fx + side * 0.015, fy + 0.006, fz - 0.005],
        scale: [1.2, 0.8, 0.4],
      });
    }
  }

  // 3d. 两条柚木墙面层板（y = 1.75 和 y = 2.20，避开 y = 1.95 長押腰线；背面嵌入墙体 8mm 杜绝白缝）
  {
    const [yLow, yHigh] = cfg.deskWall.shelvesY;
    const wallEmbed = 0.008;
    const shelfD = 0.16 + wallEmbed;
    const shelfT = 0.026;

    // 下层板 y = 1.75（x: 0.42 -> 1.88，带后背挡条并贴实南墙）
    const s1W = 1.46;
    const s1X = 1.15;
    batch.addBox('wood_golden_teak', s1W, shelfT, shelfD, {
      pos: [s1X, yLow - shelfT / 2, wallZ + wallEmbed - shelfD / 2],
      grain: 'x',
      radius: 0.004,
    });
    batch.addBox('wood_golden_teak', s1W, 0.055, 0.018, {
      pos: [s1X, yLow + 0.022, wallZ + wallEmbed - 0.009],
      grain: 'x',
      radius: 0.003,
    });

    // 下层板饰品（高度控制在 13cm 以内，避免触碰 y=1.95 長押腰线）
    // 复古翻页钟（x ≈ 0.68）
    batch.addBox('metal_black', 0.24, 0.078, 0.068, {
      pos: [0.68, yLow + 0.039, wallZ - 0.088],
      radius: 0.005,
    });
    batch.addBox('washi_paper', 0.075, 0.052, 0.004, {
      pos: [0.62, yLow + 0.039, wallZ - 0.123],
      radius: 0.001,
    });
    batch.addBox('washi_paper', 0.075, 0.052, 0.004, {
      pos: [0.74, yLow + 0.039, wallZ - 0.123],
      radius: 0.001,
    });
    // 复古木色迷你收音机（x ≈ 1.02）
    batch.addBox('wood_honey', 0.13, 0.082, 0.068, {
      pos: [1.02, yLow + 0.041, wallZ - 0.086],
      radius: 0.008,
    });
    batch.addCylinder('metal_black', 0.026, 0.026, 0.006, 16, {
      pos: [0.99, yLow + 0.041, wallZ - 0.120],
      rot: [Math.PI / 2, 0, 0],
    });
    // 陶瓷花器 + 小圆盘（x ≈ 1.56）
    batch.addCylinder('ceramic_white', 0.026, 0.036, 0.11, 16, {
      pos: [1.56, yLow + 0.055, wallZ - 0.082],
    });
    batch.addBox('wood_teak_brown', 0.18, 0.022, 0.11, {
      pos: [1.74, yLow + 0.011, wallZ - 0.085],
      radius: 0.004,
    });

    // 上层板 y = 2.20（x: 0.38 -> 1.88，背面嵌入墙体 10mm + 后背收口木条，俯瞰视角完全贴实无白缝）
    const s2W = 1.50;
    const s2X = 1.13;
    const s2D = 0.20 + 0.010;
    batch.addBox('wood_golden_teak', s2W, 0.028, s2D, {
      pos: [s2X, yHigh - 0.014, wallZ + 0.010 - s2D / 2],
      grain: 'x',
      radius: 0.004,
    });
    batch.addBox('wood_golden_teak', s2W, 0.036, 0.018, {
      pos: [s2X, yHigh + 0.012, wallZ + 0.006 - 0.009],
      grain: 'x',
      radius: 0.003,
    });
    // 3 处金属 L 形隐藏托架（紧贴南墙）
    for (const bx of [0.55, 1.13, 1.72]) {
      batch.addBox('metal_chrome', 0.018, 0.065, 0.016, {
        pos: [bx, yHigh - 0.052, wallZ - 0.005],
        radius: 0.002,
      });
      batch.addBox('metal_chrome', 0.018, 0.012, 0.13, {
        pos: [bx, yHigh - 0.032, wallZ - 0.070],
        radius: 0.002,
      });
    }
    // 上层板放置牛皮纸收纳盒、藤编筐与木盒（V2 退场白色塑料盒）
    batch.addBox('paper_kraft', 0.30, 0.16, 0.16, {
      pos: [0.64, yHigh + 0.08, wallZ - 0.10],
      radius: 0.006,
    });
    batch.addBox('rattan_weave', 0.28, 0.15, 0.16, {
      pos: [1.02, yHigh + 0.075, wallZ - 0.10],
      radius: 0.012,
    });
    batch.addBox('wood_teak_brown', 0.26, 0.14, 0.16, {
      pos: [1.56, yHigh + 0.07, wallZ - 0.10],
      radius: 0.006,
    });
  }

  batch.commit(group, 'desk');

  // =========================================================================
  // 4. 镀铬扶手椅（独立子 Group，方便旋转对齐：x=0.90, z=3.45 面向南 +Z，参考 2.png / 6.png）
  // =========================================================================
  const chairGroup = buildChromeArmchair(ctx, cfg.chair);
  group.add(chairGroup);

  return group;
}

function buildChromeArmchair(ctx, chairCfg) {
  const THREE = ctx.THREE;
  const chairGroup = new THREE.Group();
  chairGroup.name = 'casework_chair';
  chairGroup.position.set(chairCfg.x, 0, chairCfg.z);
  chairGroup.rotation.y = chairCfg.rotationY; // 面向 +Z（书桌）

  const cb = new GeometryBatcher(ctx);

  // 本地坐标约定：+Z 为椅子朝向（前，面向书桌），-Z 为椅背（后），±X 为左右扶手
  // 1) 五星镀铬脚架 + 黑色万向轮
  const casterY = 0.026;
  const hubY = 0.095;
  const armLen = 0.265;

  cb.addCylinder('metal_chrome', 0.028, 0.032, 0.065, 18, { pos: [0, hubY, 0] });
  // 气压升降镀铬中柱
  cb.addCylinder('metal_chrome', 0.022, 0.026, 0.30, 18, { pos: [0, 0.25, 0] });
  cb.addCylinder('metal_black', 0.032, 0.032, 0.045, 16, { pos: [0, 0.405, 0] });

  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.25;
    const ex = Math.cos(a) * armLen;
    const ez = Math.sin(a) * armLen;
    // 支脚镀铬斜臂
    cb.addTube('metal_chrome', [
      [Math.cos(a) * 0.024, hubY + 0.006, Math.sin(a) * 0.024],
      [ex * 0.55, hubY - 0.012, ez * 0.55],
      [ex, casterY + 0.036, ez],
    ], 0.011, 12, 8);
    // 轮轴竖杆 + 黑色双轮
    cb.addCylinder('metal_chrome', 0.007, 0.007, 0.024, 10, { pos: [ex, casterY + 0.020, ez] });
    cb.addCylinder('metal_black', 0.024, 0.024, 0.028, 14, {
      pos: [ex, casterY, ez],
      rot: [0, a, Math.PI / 2],
    });
  }

  // 2) 坐垫与靠背（柚木棕弯板外托 + 棕褐色皮质厚坐垫，参考 2.png / 6.png）
  const seatY = 0.455;
  const seatW = 0.46;
  const seatD = 0.44;
  // 坐垫底部柚木棕曲木壳
  cb.addBox('wood_teak_brown', seatW + 0.014, 0.022, seatD + 0.010, {
    pos: [0, seatY - 0.024, 0.01],
    grain: 'x',
    radius: 0.009,
  });
  // 坐垫主软包（皮/绒）
  cb.addBox('leather_tan', seatW, 0.068, seatD, {
    pos: [0, seatY + 0.014, 0.01],
    radius: 0.022,
    segments: 3,
  });

  // 靠背（位于 -Z 侧，轻微后仰 9°）
  const backY = 0.675;
  const backZ = -0.205;
  const backTilt = -0.15;
  // 靠背外侧柚木棕曲木背壳
  cb.addBox('wood_teak_brown', seatW + 0.010, 0.30, 0.022, {
    pos: [0, backY, backZ - 0.028],
    rot: [backTilt, 0, 0],
    grain: 'x',
    radius: 0.009,
  });
  // 靠背皮质软包
  cb.addBox('leather_tan', seatW - 0.008, 0.285, 0.056, {
    pos: [0, backY, backZ + 0.005],
    rot: [backTilt, 0, 0],
    radius: 0.020,
    segments: 3,
  });

  // 3) 连续弯曲镀铬管架（左右扶手 + 绕靠背连接管，经典包豪斯轮廓）
  const armX = seatW / 2 + 0.024; // ±0.254
  const armY = 0.655;
  for (const side of [-1, 1]) {
    const x = side * armX;
    cb.addTube('metal_chrome', [
      [x * 0.72, seatY - 0.036, 0.14],   // 坐底前连接
      [x, seatY - 0.030, 0.14],          // 向外转出
      [x, seatY - 0.020, -0.195],        // 沿坐垫下缘向后
      [x, armY - 0.015, -0.215],         // 向上弯曲至扶手高度
      [x, armY, -0.175],                 // 拐向前方扶手
      [x, armY, 0.165],                  // 扶手前端
    ], 0.0105, 32, 10, { tension: 0.22 });

    // 扶手顶面柚木棕实木扶手条
    cb.addBox('wood_teak_brown', 0.032, 0.018, 0.28, {
      pos: [x, armY + 0.012, 0.01],
      grain: 'z',
      radius: 0.006,
    });
  }

  // 靠背后方横向镀铬连接横管（左右立管相连并固定靠背）
  cb.addTube('metal_chrome', [
    [-armX, 0.64, -0.215],
    [-armX * 0.88, 0.64, -0.242],
    [0, 0.64, -0.246],
    [armX * 0.88, 0.64, -0.242],
    [armX, 0.64, -0.215],
  ], 0.010, 20, 10);

  cb.commit(chairGroup, 'chair');
  return chairGroup;
}
