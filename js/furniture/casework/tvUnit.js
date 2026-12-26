// 电视矮柜（长虹玻璃门 + 开放格）+ 43 寸壁挂电视 + 透明玻璃罩音箱 + 白色主机 + 手柄（参考 5.png）

import { GeometryBatcher, cloneEmissiveMat, createRNG } from './helpers.js';

export function buildTvUnit(ctx, cfg, bookCollector) {
  const THREE = ctx.THREE;
  const group = new THREE.Group();
  group.name = 'casework_tvUnit';

  const batch = new GeometryBatcher(ctx);
  const rng = createRNG(10501);

  const { minX, maxX, minZ, maxZ, height } = cfg.tvUnit;
  const depth = maxX - minX;        // 0.32
  const width = maxZ - minZ;        // 1.20
  const centerZ = (minZ + maxZ) / 2; // 0.72

  const boardT = 0.022;
  const plinthH = 0.036;
  const bodyBottomY = plinthH;
  const bodyTopY = height - boardT;
  const innerH = bodyTopY - bodyBottomY;
  const innerCenterY = (bodyBottomY + bodyTopY) / 2;

  // --- 1. 电视矮柜主体（金柚木） ---
  // 内缩踢脚底座（营造轻盈悬浮阴影）
  batch.addBox('wood_golden_teak', depth - 0.04, plinthH, width - 0.04, {
    pos: [minX + (depth - 0.04) / 2, plinthH / 2, centerZ],
    grain: 'z',
    radius: 0.003,
  });

  // 顶板
  batch.addBox('wood_golden_teak', depth, boardT, width, {
    pos: [minX + depth / 2, height - boardT / 2, centerZ],
    grain: 'z',
    radius: 0.005,
  });

  // 底板
  batch.addBox('wood_golden_teak', depth - 0.006, boardT, width, {
    pos: [minX + (depth - 0.006) / 2, bodyBottomY + boardT / 2, centerZ],
    grain: 'z',
    radius: 0.004,
  });

  // 背板（略内退贴西墙）
  batch.addBox('wood_golden_teak', 0.012, innerH, width - 0.012, {
    pos: [minX + 0.010, innerCenterY, centerZ],
    grain: 'z',
    radius: 0.003,
  });

  // 左右侧板 + 内部 3 块竖隔板（将 1.20m 分为 4 个 0.29m 开间：北侧 3 格长虹玻璃门 + 南侧 1 格开放格）
  const bayCount = 4;
  const usableW = width - boardT;
  const baySpan = usableW / bayCount;
  for (let i = 0; i <= bayCount; i++) {
    const zPos = minZ + boardT / 2 + i * baySpan;
    const isOuter = i === 0 || i === bayCount;
    const panelD = isOuter ? depth - 0.004 : depth - 0.030;
    const panelX = isOuter ? minX + panelD / 2 : minX + 0.014 + panelD / 2;
    batch.addBox('wood_golden_teak', panelD, innerH, isOuter ? boardT : 0.018, {
      pos: [panelX, innerCenterY, zPos],
      grain: 'y',
      radius: 0.0035,
    });
  }

  // 3 扇长虹玻璃门（北侧前 3 格：i = 0, 1, 2）+ 内部隔板与隐约可见书本/小物
  const doorH = innerH - boardT - 0.006;
  const doorCenterY = bodyBottomY + boardT + doorH / 2 + 0.003;
  const doorX = maxX - 0.013;
  const frameBorder = 0.024;

  for (let i = 0; i < 3; i++) {
    const bayMinZ = minZ + boardT / 2 + i * baySpan + 0.009;
    const bayMaxZ = minZ + boardT / 2 + (i + 1) * baySpan - 0.009;
    const bayW = bayMaxZ - bayMinZ;
    const bayMidZ = (bayMinZ + bayMaxZ) / 2;

    // 门框（金柚木细边框）
    batch.addFrame('wood_golden_teak', bayW - 0.004, doorH, 0.018, frameBorder, {
      pos: [doorX, doorCenterY, bayMidZ],
      faceAxis: 'x',
      radius: 0.003,
    });

    // 长虹玻璃面板（内嵌于门框）
    batch.addBox('glass_fluted', 0.005, doorH - frameBorder * 1.8, bayW - frameBorder * 1.8, {
      pos: [doorX - 0.002, doorCenterY, bayMidZ],
      grain: 'y',
      radius: 0.001,
    });

    // 极简暗色竖向小拉手（贴靠门边）
    const pullZ = i === 1 ? bayMinZ + 0.014 : bayMaxZ - 0.014;
    batch.addBox('metal_black', 0.008, 0.055, 0.006, {
      pos: [maxX + 0.001, doorCenterY + 0.06, pullZ],
      grain: 'y',
      radius: 0.002,
    });

    // 柜内活动层板（透过长虹玻璃能看到朦胧轮廓与竖向书脊，参考 5.png）
    const shelfY = bodyBottomY + boardT + doorH * 0.48;
    batch.addBox('wood_golden_teak', depth - 0.055, 0.015, bayW - 0.006, {
      pos: [minX + 0.018 + (depth - 0.055) / 2, shelfY, bayMidZ],
      grain: 'z',
      radius: 0.003,
    });

    // 第 1 格下层与第 2 格放几本书（透过长虹玻璃显露竖条色彩，参考 5.png 左下）
    if (bookCollector && i < 2) {
      bookCollector.addWestShelfRow({
        xBack: 0.03,
        xFront: 0.25,
        yBottom: bodyBottomY + boardT,
        zStart: bayMinZ + 0.01,
        zEnd: bayMaxZ - 0.01,
        minHeight: 0.14,
        maxHeight: 0.17,
        rng,
        allowStack: false,
        allowLean: false,
      });
    } else {
      // 第 3 格内放牛皮纸档案盒（V2 退场白色塑料盒）
      batch.addBox('paper_kraft', 0.19, 0.13, 0.20, {
        pos: [minX + 0.14, bodyBottomY + boardT + 0.065, bayMidZ],
        radius: 0.006,
      });
    }
  }

  // 南侧第 4 格开放格（i = 3）：双层黑色金属收纳托盘 + 游戏配件（参考 5.png 右下）
  {
    const bayMinZ = minZ + boardT / 2 + 3 * baySpan + 0.011;
    const bayMaxZ = maxZ - boardT;
    const bayW = bayMaxZ - bayMinZ;
    const bayMidZ = (bayMinZ + bayMaxZ) / 2;
    const baseY = bodyBottomY + boardT;

    // 黑色金属双层支架腿
    for (const dx of [0.06, 0.24]) {
      for (const dz of [-bayW * 0.40, bayW * 0.40]) {
        batch.addCylinder('metal_black', 0.004, 0.004, 0.21, 10, {
          pos: [minX + dx, baseY + 0.105, bayMidZ + dz],
        });
      }
    }
    // 两层托盘
    for (const ty of [0.095, 0.195]) {
      batch.addBox('metal_black', 0.22, 0.006, bayW * 0.84, {
        pos: [minX + 0.15, baseY + ty, bayMidZ],
        radius: 0.002,
      });
    }
    // 下层放深色迷你机顶盒 / 扩展坞，中层放白耳机盒
    batch.addBox('metal_black', 0.17, 0.036, 0.16, {
      pos: [minX + 0.15, baseY + 0.018, bayMidZ],
      radius: 0.005,
    });
    batch.addBox('plastic_white', 0.055, 0.024, 0.055, {
      pos: [minX + 0.18, baseY + 0.112, bayMidZ - 0.04],
      radius: 0.008,
    });
    batch.addBox('ceramic_white', 0.12, 0.016, 0.13, {
      pos: [minX + 0.15, baseY + 0.206, bayMidZ + 0.01],
      radius: 0.004,
    });
  }

  // --- 2. 电视矮柜台面物件（y = 0.52，参考 5.png） ---
  const topY = height;

  // 2a. 透明玻璃罩音箱（哈曼卡顿 Aura 风格，北侧 z ≈ 0.27）
  {
    const sx = 0.18;
    const sz = 0.27;
    // 底部防滑脚垫
    batch.addCylinder('metal_black', 0.088, 0.092, 0.012, 24, {
      pos: [sx, topY + 0.006, sz],
    });
    // 黑色织物/哑光主底座（略收腰）
    batch.addCylinder('metal_black', 0.094, 0.090, 0.072, 28, {
      pos: [sx, topY + 0.048, sz],
    });
    // 底座顶部镀铬细装饰环
    batch.addTorus('metal_chrome', 0.092, 0.0035, 10, 28, {
      pos: [sx, topY + 0.084, sz],
      rot: [Math.PI / 2, 0, 0],
    });
    // 内部倒相管/低音锥（透过玻璃罩清晰可见）
    batch.addCylinder('metal_black', 0.028, 0.046, 0.092, 20, {
      pos: [sx, topY + 0.125, sz],
    });
    batch.addTorus('metal_chrome', 0.032, 0.004, 8, 20, {
      pos: [sx, topY + 0.168, sz],
      rot: [Math.PI / 2, 0, 0],
    });
    // 透明玻璃钟形罩（圆柱 + 半球顶）
    batch.addCylinder('glass_clear', 0.086, 0.092, 0.105, 28, {
      pos: [sx, topY + 0.136, sz],
      openEnded: true,
    });
    batch.addSphere('glass_clear', 0.086, 24, 14, {
      pos: [sx, topY + 0.188, sz],
      thetaStart: 0,
      thetaLength: Math.PI * 0.52,
    });
  }

  // 2b. 白色迷你主机（圆角紧凑机身，位于 z ≈ 0.56）
  {
    const cx = 0.175;
    const cz = 0.56;
    // 黑色悬浮微脚垫
    batch.addBox('metal_black', 0.155, 0.008, 0.165, {
      pos: [cx, topY + 0.004, cz],
      radius: 0.003,
    });
    // 白色主机圆角机壳
    batch.addBox('plastic_white', 0.185, 0.086, 0.195, {
      pos: [cx, topY + 0.051, cz],
      radius: 0.014,
    });
    // 正面（朝 +X）细长光驱/散热条与镀铬电源指示点
    batch.addBox('metal_black', 0.004, 0.008, 0.09, {
      pos: [cx + 0.092, topY + 0.035, cz + 0.02],
      radius: 0.001,
    });
    batch.addCylinder('metal_chrome', 0.005, 0.005, 0.004, 12, {
      pos: [cx + 0.092, topY + 0.035, cz - 0.055],
      rot: [0, 0, Math.PI / 2],
    });
  }

  // 2c. 游戏手柄（黑白双色人体工学握把 + 双摇杆，位于 z ≈ 0.84）
  {
    const gx = 0.21;
    const gz = 0.84;
    const gy = topY + 0.022;
    const yaw = -0.35; // 自然斜放在电视柜上

    const padGroup = new THREE.Matrix4();
    const rotM = new THREE.Matrix4().makeRotationY(yaw);
    const transM = new THREE.Matrix4().makeTranslation(gx, gy, gz);
    padGroup.multiplyMatrices(transM, rotM);

    const addPadPart = (matKey, geo, lx, ly, lz, rx = 0, ry = 0, rz = 0) => {
      const localM = new THREE.Matrix4().compose(
        new THREE.Vector3(lx, ly, lz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
        new THREE.Vector3(1, 1, 1)
      );
      localM.premultiply(padGroup);
      batch.addGeo(matKey, geo, { matrix: localM, uvOffset: false });
    };

    // 中央触摸板区（白色机身 + 黑色中槽）
    addPadPart('plastic_white', new THREE.BoxGeometry(0.088, 0.026, 0.064), 0, 0.004, 0);
    addPadPart('metal_black', new THREE.BoxGeometry(0.044, 0.010, 0.042), 0, 0.014, -0.006);
    // 左右握把（略向下倾斜展开）
    for (const side of [-1, 1]) {
      addPadPart(
        'plastic_white',
        new THREE.CapsuleGeometry(0.016, 0.054, 6, 12),
        side * 0.052,
        -0.004,
        0.022,
        1.15,
        0,
        side * -0.28
      );
      // 黑色内侧防滑底壳
      addPadPart(
        'metal_black',
        new THREE.CapsuleGeometry(0.013, 0.042, 5, 10),
        side * 0.046,
        -0.008,
        0.018,
        1.15,
        0,
        side * -0.28
      );
      // 双摇杆蘑菇头
      addPadPart('metal_black', new THREE.CylinderGeometry(0.009, 0.007, 0.014, 12), side * 0.020, 0.020, 0.012);
    }
  }

  // --- 3. 43 寸壁挂电视（挂西墙，中心 z=0.72，底边 y=0.98） ---
  const tv = cfg.tv;
  const tvCenterY = tv.bottomY + tv.height / 2; // 1.26
  const tvFrontX = tv.mountX + tv.depth;        // 0.055

  // 墙壁挂架（贴西墙 x=0 -> 0.025）
  batch.addBox('metal_black', tv.mountX, 0.16, 0.34, {
    pos: [tv.mountX / 2, tvCenterY, tv.centerZ],
    radius: 0.003,
  });

  // 电视背面机身（略收边，有超薄电视的台阶层次）
  batch.addBox('metal_black', 0.018, tv.height - 0.03, tv.width - 0.03, {
    pos: [tv.mountX + 0.009, tvCenterY, tv.centerZ],
    radius: 0.005,
  });

  // 电视极窄边框（完整尺寸 0.96 × 0.56）
  batch.addBox('metal_black', 0.014, tv.height, tv.width, {
    pos: [tvFrontX - 0.007, tvCenterY, tv.centerZ],
    radius: 0.004,
  });

  // 底部微凸红外接收条
  batch.addBox('metal_black', 0.010, 0.010, 0.08, {
    pos: [tvFrontX - 0.004, tv.bottomY - 0.004, tv.centerZ],
    radius: 0.002,
  });

  // 电视屏幕（独立 Mesh，使用克隆的 screen_black 材质以便夜晚微弱发光不影响其他屏幕）
  const tvScreenGeo = new THREE.PlaneGeometry(tv.width - 0.018, tv.height - 0.018);
  tvScreenGeo.rotateY(Math.PI / 2); // 朝向 +X（面对床）
  const tvScreenMat = cloneEmissiveMat(ctx, 'screen_black', 0x5c738f, 0.0);
  const tvScreenMesh = new THREE.Mesh(tvScreenGeo, tvScreenMat);
  tvScreenMesh.name = 'tv43_screen';
  tvScreenMesh.position.set(tvFrontX + 0.0008, tvCenterY, tv.centerZ);
  tvScreenMesh.receiveShadow = true;
  group.add(tvScreenMesh);

  // 登记电视屏灯光锚点与自发光（夜晚微弱冷蓝柔光）
  const tvAnchor = new THREE.Object3D();
  tvAnchor.name = 'anchor_tvScreen';
  tvAnchor.position.set(tvFrontX + 0.03, tvCenterY, tv.centerZ);
  group.add(tvAnchor);
  if (typeof ctx.addAnchor === 'function') {
    ctx.addAnchor('tvScreen', tvAnchor);
  }
  if (typeof ctx.addEmissive === 'function') {
    ctx.addEmissive('tvScreen', tvScreenMat, { day: 0.0, dusk: 0.06, night: 0.32 });
  }

  batch.commit(group, 'tvUnit');
  return group;
}
