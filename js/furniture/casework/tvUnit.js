// V3 可移动 27 寸带轮实木游戏支架推车（原 tvUnit 键保留兼容）
// 本地坐标原点 = 轮底中心；屏幕正面朝局部 +z
// 监听 'gamingMode'，0.9s smoothstep 动画在「东墙推车暗格」与「房中游戏位」之间滑动

import { GeometryBatcher, cloneEmissiveMat, createRNG } from './helpers.js';

// 512×300 日系黄昏冒险游戏主界面 Canvas 贴图
function makeGamingScreenTexture(THREE) {
  const W = 512;
  const H = 300;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d');

  // 暮色天空渐变（深靛蓝 -> 暖橙）
  const sky = g.createLinearGradient(0, 0, 0, H * 0.72);
  sky.addColorStop(0.0, '#1b2340');
  sky.addColorStop(0.42, '#3a3f6b');
  sky.addColorStop(0.72, '#b06a4a');
  sky.addColorStop(1.0, '#f0a35e');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, H);

  // 落日
  const sunX = W * 0.68;
  const sunY = H * 0.60;
  const sunGrad = g.createRadialGradient(sunX, sunY, 4, sunX, sunY, 78);
  sunGrad.addColorStop(0, 'rgba(255,236,190,0.98)');
  sunGrad.addColorStop(0.35, 'rgba(255,196,120,0.72)');
  sunGrad.addColorStop(1, 'rgba(255,150,80,0)');
  g.fillStyle = sunGrad;
  g.beginPath();
  g.arc(sunX, sunY, 78, 0, Math.PI * 2);
  g.fill();

  // 远山剪影
  g.fillStyle = 'rgba(28,32,58,0.92)';
  g.beginPath();
  g.moveTo(0, H * 0.74);
  g.lineTo(W * 0.16, H * 0.60);
  g.lineTo(W * 0.30, H * 0.70);
  g.lineTo(W * 0.46, H * 0.56);
  g.lineTo(W * 0.62, H * 0.70);
  g.lineTo(W * 0.80, H * 0.62);
  g.lineTo(W, H * 0.74);
  g.lineTo(W, H);
  g.lineTo(0, H);
  g.closePath();
  g.fill();

  // 近景地面
  const ground = g.createLinearGradient(0, H * 0.74, 0, H);
  ground.addColorStop(0, '#20263f');
  ground.addColorStop(1, '#12162a');
  g.fillStyle = ground;
  g.fillRect(0, H * 0.74, W, H * 0.26);

  // 星点
  g.fillStyle = 'rgba(255,255,255,0.75)';
  for (let i = 0; i < 46; i++) {
    const sx = (i * 97.13) % W;
    const sy = ((i * 53.7) % (H * 0.42));
    const r = (i % 3 === 0) ? 1.5 : 0.9;
    g.beginPath();
    g.arc(sx, sy, r, 0, Math.PI * 2);
    g.fill();
  }

  // 顶部 HUD 条
  g.fillStyle = 'rgba(12,16,30,0.55)';
  g.fillRect(0, 0, W, 34);
  g.fillStyle = '#f4e6c8';
  g.font = 'bold 17px "Hiragino Sans", "Noto Sans JP", sans-serif';
  g.textBaseline = 'middle';
  g.fillText('黄昏の旅人  —  Chapter 03', 16, 18);

  // 右上角小图标（心/金币）
  g.fillStyle = '#f0a35e';
  g.beginPath();
  g.arc(W - 96, 17, 6, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#f4e6c8';
  g.font = 'bold 15px sans-serif';
  g.fillText('× 12', W - 84, 18);

  // 底部对话框
  g.fillStyle = 'rgba(10,14,26,0.72)';
  g.fillRect(24, H - 92, W - 48, 68);
  g.strokeStyle = 'rgba(240,163,94,0.85)';
  g.lineWidth = 2;
  g.strokeRect(24, H - 92, W - 48, 68);
  g.fillStyle = '#f4e6c8';
  g.font = '15px "Hiragino Sans", "Noto Sans JP", sans-serif';
  g.fillText('「海边的电车，今天也准时到站了。」', 40, H - 68);
  g.fillStyle = 'rgba(240,163,94,0.9)';
  g.font = '13px sans-serif';
  g.fillText('▶ 按 A 继续', 40, H - 42);

  // 左下角小地图
  g.fillStyle = 'rgba(10,14,26,0.6)';
  g.fillRect(24, 46, 96, 66);
  g.strokeStyle = 'rgba(244,230,200,0.5)';
  g.lineWidth = 1.5;
  g.strokeRect(24, 46, 96, 66);
  g.fillStyle = 'rgba(240,163,94,0.9)';
  g.fillRect(40, 62, 12, 12);
  g.fillStyle = 'rgba(244,230,200,0.75)';
  g.fillRect(66, 78, 10, 10);
  g.fillRect(88, 58, 8, 8);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function buildTvUnit(ctx, cfg, bookCollector) {
  const THREE = ctx.THREE;
  const group = new THREE.Group();
  group.name = 'gaming_rolling_cart';
  group.userData.skipMerge = true;

  const batch = new GeometryBatcher(ctx);
  const rng = createRNG(10501);

  const cartCfg = cfg.tvUnit || {};
  const dock = cartCfg.dock || { x: 2.45, z: 3.32, rotY: -Math.PI / 2 };
  const gaming = cartCfg.gaming || { x: 0.86, z: 1.76, rotY: 0.58 };
  const screenSize = cartCfg.screenSize || { width: 0.61, height: 0.36, depth: 0.024 };
  const wheelH = cartCfg.wheelHeight ?? 0.055;
  const cabinetTopY = cartCfg.cabinetTopY ?? 0.44;
  const dockTopY = cartCfg.dockTopY ?? 1.06;
  const gamingScreenCenterY = cartCfg.gamingScreenCenterY ?? 0.98;

  // 推车本地尺寸
  const cabW = 0.52;   // 沿局部 X
  const cabD = 0.36;   // 沿局部 Z
  const cabH = cabinetTopY - wheelH; // 0.385
  const cabCenterY = wheelH + cabH / 2;

  // --- 1. 4 颗哑光黑静音 PU 万向轮（y 0..0.055） ---
  const wheelPositions = [
    [-0.21, -0.13],
    [0.21, -0.13],
    [-0.21, 0.13],
    [0.21, 0.13],
  ];
  for (const [wx, wz] of wheelPositions) {
    // 轮子本体（横置圆柱，轴沿 X）
    batch.addCylinder('metal_black', 0.026, 0.026, 0.022, 16, {
      pos: [wx, 0.026, wz],
      rot: [0, 0, Math.PI / 2],
    });
    // 轮叉支架
    batch.addBox('metal_black', 0.030, 0.020, 0.030, {
      pos: [wx, 0.048, wz],
      radius: 0.003,
    });
    // 顶部安装盘
    batch.addCylinder('metal_black', 0.020, 0.020, 0.008, 14, {
      pos: [wx, wheelH - 0.004, wz],
    });
  }

  // --- 2. 下部温润胡桃木矮柜箱（开放双层格） ---
  const boardT = 0.018;
  // 顶板
  batch.addBox('wood_golden_teak', cabW, boardT, cabD, {
    pos: [0, cabinetTopY - boardT / 2, 0],
    grain: 'x',
    radius: 0.005,
  });
  // 底板
  batch.addBox('wood_golden_teak', cabW - 0.006, boardT, cabD - 0.006, {
    pos: [0, wheelH + boardT / 2, 0],
    grain: 'x',
    radius: 0.004,
  });
  // 左右侧板
  for (const sx of [-1, 1]) {
    batch.addBox('wood_golden_teak', boardT, cabH - boardT * 2, cabD, {
      pos: [sx * (cabW / 2 - boardT / 2), cabCenterY, 0],
      grain: 'y',
      radius: 0.004,
    });
  }
  // 背板（局部 -z 侧）
  batch.addBox('wood_golden_teak', cabW - boardT * 2, cabH - boardT * 2, 0.010, {
    pos: [0, cabCenterY, -(cabD / 2 - 0.005)],
    grain: 'y',
    radius: 0.003,
  });
  // 中间层板（分上下两层开放格）
  const midShelfY = wheelH + cabH * 0.52;
  batch.addBox('wood_golden_teak', cabW - boardT * 2, 0.014, cabD - 0.020, {
    pos: [0, midShelfY, 0.004],
    grain: 'x',
    radius: 0.003,
  });

  // 2a. 上层开放格：白色游戏主机（圆角紧凑机身）
  {
    const hostY = midShelfY + 0.007 + 0.045;
    batch.addBox('metal_black', 0.150, 0.008, 0.160, {
      pos: [-0.10, midShelfY + 0.011, 0.01],
      radius: 0.003,
    });
    batch.addBox('plastic_white', 0.180, 0.082, 0.190, {
      pos: [-0.10, hostY, 0.01],
      radius: 0.014,
    });
    // 正面（朝 +z）细长散热条
    batch.addBox('metal_black', 0.090, 0.008, 0.004, {
      pos: [-0.10, hostY - 0.012, 0.106],
      radius: 0.001,
    });
    // 电源指示点
    batch.addCylinder('metal_chrome', 0.005, 0.005, 0.004, 12, {
      pos: [-0.10 + 0.055, hostY - 0.012, 0.106],
      rot: [Math.PI / 2, 0, 0],
    });
  }

  // 2b. 上层开放格：游戏手柄（黑白双色）
  {
    const gx = 0.14;
    const gz = 0.02;
    const gy = midShelfY + 0.007 + 0.022;
    const yaw = -0.35;
    const padM = new THREE.Matrix4().multiplyMatrices(
      new THREE.Matrix4().makeTranslation(gx, gy, gz),
      new THREE.Matrix4().makeRotationY(yaw)
    );
    const addPadPart = (matKey, geo, lx, ly, lz, rx = 0, ry = 0, rz = 0) => {
      const localM = new THREE.Matrix4().compose(
        new THREE.Vector3(lx, ly, lz),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
        new THREE.Vector3(1, 1, 1)
      );
      localM.premultiply(padM);
      batch.addGeo(matKey, geo, { matrix: localM, uvOffset: false });
    };
    addPadPart('plastic_white', new THREE.BoxGeometry(0.088, 0.026, 0.064), 0, 0.004, 0);
    addPadPart('metal_black', new THREE.BoxGeometry(0.044, 0.010, 0.042), 0, 0.014, -0.006);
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
      addPadPart('metal_black', new THREE.CylinderGeometry(0.009, 0.007, 0.014, 12), side * 0.020, 0.020, 0.012);
    }
  }

  // 2c. 下层开放格：深灰理线盒 + 备用线材
  {
    const boxY = wheelH + boardT + 0.055;
    batch.addBox('metal_black', 0.20, 0.10, 0.16, {
      pos: [-0.10, boxY, 0.0],
      radius: 0.008,
    });
    // 理线盒正面小孔
    batch.addCylinder('metal_chrome', 0.010, 0.010, 0.004, 12, {
      pos: [-0.10, boxY + 0.02, 0.082],
      rot: [Math.PI / 2, 0, 0],
    });
    // 备用线材卷
    batch.addTorus('metal_black', 0.045, 0.010, 8, 18, {
      pos: [0.14, wheelH + boardT + 0.020, 0.0],
      rot: [Math.PI / 2, 0, 0],
    });
    batch.addTorus('metal_black', 0.038, 0.009, 8, 18, {
      pos: [0.14, wheelH + boardT + 0.040, 0.0],
      rot: [Math.PI / 2, 0, 0],
    });
  }

  // 立柱底座（固定在柜顶，靠近后侧 -0.05 支撑立柱）
  batch.addBox('wood_golden_teak', 0.14, 0.020, 0.14, {
    pos: [0, cabinetTopY + 0.010, -0.050],
    grain: 'x',
    radius: 0.004,
  });

  // --- 3. 可升降黑铁+胡桃木立柱（columnGroup，位于显示器背面 -z，绝不穿出屏幕正面） ---
  const columnGroup = new THREE.Group();
  columnGroup.name = 'cart_column';
  columnGroup.userData.skipMerge = true;
  group.add(columnGroup);

  const colBatch = new GeometryBatcher(ctx);
  // 黑铁方管立柱（可升降段，位于 z = -0.050 稳稳在显示器背面之后）
  const colH = 0.48;
  colBatch.addBox('metal_black', 0.036, colH, 0.036, {
    pos: [0, colH / 2, -0.050],
    radius: 0.004,
  });
  // 显示器背面 VESA 连接块（z = -0.024 连接立柱与屏幕背板）
  colBatch.addBox('metal_black', 0.10, 0.10, 0.024, {
    pos: [0, colH, -0.024],
    radius: 0.004,
  });
  colBatch.commit(columnGroup, 'cartColumn');
  columnGroup.traverse((o) => { o.userData.skipMerge = true; });

  // --- 4. 27 寸显示器（独立 Group，随立柱升降） ---
  const screenGroup = new THREE.Group();
  screenGroup.name = 'cart_screen';
  screenGroup.userData.skipMerge = true;
  columnGroup.add(screenGroup);

  const scrW = screenSize.width;   // 0.61
  const scrH = screenSize.height;  // 0.36
  const scrD = screenSize.depth;   // 0.024
  const screenCenterLocalY = colH; // 相对 columnGroup 原点，居中贴在 VESA 块前方

  const scrBatch = new GeometryBatcher(ctx);
  // 显示器机身（极窄黑边框）
  scrBatch.addBox('metal_black', scrW, scrH, scrD, {
    pos: [0, screenCenterLocalY, 0],
    grain: 'x',
    radius: 0.006,
  });
  // 底部微凸红外接收条
  scrBatch.addBox('metal_black', 0.08, 0.010, 0.010, {
    pos: [0, screenCenterLocalY - scrH / 2 - 0.004, 0.004],
    radius: 0.002,
  });
  scrBatch.commit(screenGroup, 'cartScreenBody');
  screenGroup.traverse((o) => { o.userData.skipMerge = true; });

  // 屏幕正面贴图（独立 Mesh，Canvas 贴图 + 自发光）
  const screenTex = makeGamingScreenTexture(THREE);
  const screenMat = new THREE.MeshStandardMaterial({
    map: screenTex,
    emissiveMap: screenTex,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.0,
    roughness: 0.35,
    metalness: 0.0,
  });
  screenMat.name = 'gaming_cart_screen';
  const screenGeo = new THREE.PlaneGeometry(scrW - 0.020, scrH - 0.020);
  const screenMesh = new THREE.Mesh(screenGeo, screenMat);
  screenMesh.name = 'gaming_cart_screen_mesh';
  screenMesh.position.set(0, screenCenterLocalY, scrD / 2 + 0.0008);
  screenMesh.receiveShadow = false;
  screenMesh.castShadow = false;
  screenMesh.userData.skipMerge = true;
  screenGroup.add(screenMesh);

  // 登记锚点 'tvScreen' 与自发光（动画中自驱 emissiveIntensity）
  const tvAnchor = new THREE.Object3D();
  tvAnchor.name = 'anchor_tvScreen';
  tvAnchor.position.set(0, screenCenterLocalY, scrD / 2 + 0.03);
  screenGroup.add(tvAnchor);
  if (typeof ctx.addAnchor === 'function') {
    ctx.addAnchor('tvScreen', tvAnchor);
  }
  if (typeof ctx.addEmissive === 'function') {
    ctx.addEmissive('tvScreen', screenMat, { day: 0.0, dusk: 0.0, night: 0.0 });
  }

  // 提交推车主体合批
  batch.commit(group, 'cartBody');
  group.traverse((o) => { o.userData.skipMerge = true; });

  // --- 5. 动画状态与碰撞盒 ---
  // 立柱升降：hidden 时屏中心 y=0.84（顶 y=1.02 <= 1.10 藏布帘后）；gaming 时屏中心 y=0.98
  const hiddenScreenCenterY = 0.84;
  const gamingScreenCenterYVal = gamingScreenCenterY;
  // columnGroup 原点 y = cabinetTopY；屏中心相对 columnGroup 原点 = screenCenterLocalY
  const hiddenColY = hiddenScreenCenterY - screenCenterLocalY;
  const gamingColY = gamingScreenCenterYVal - screenCenterLocalY;

  let animT = 0; // 0 = hidden, 1 = gaming
  let targetT = 0;
  let animating = false;
  let pendingEnvUpdate = false;

  // 动态碰撞盒（默认停在东墙推车暗格）
  const cartCollider = (typeof ctx.addCollider === 'function')
    ? ctx.addCollider({
        minX: 2.20,
        maxX: 2.72,
        minZ: 3.06,
        maxZ: 3.58,
        name: '移动游戏推车',
      })
    : null;

  const smoothstep = (t) => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;

  // 更新推车变换、立柱高度、屏幕发光与碰撞盒
  function applyState(t) {
    const s = smoothstep(t);
    const x = lerp(dock.x, gaming.x, s);
    const z = lerp(dock.z, gaming.z, s);
    const rotY = lerp(dock.rotY, gaming.rotY, s);

    group.position.set(x, 0, z);
    group.rotation.y = rotY;

    // 立柱升降
    columnGroup.position.y = lerp(hiddenColY, gamingColY, s);

    // 屏幕自发光与息屏（hidden 时息屏哑黑，拉出时平滑亮起温馨游戏界面）
    screenMat.color.setScalar(0.06 + 0.94 * s);
    screenMat.emissiveIntensity = s * 0.65;

    // 动态碰撞盒（推车占地约 0.52 × 0.36，随位置旋转近似为轴对齐盒）
    if (cartCollider) {
      const halfW = 0.28;
      const halfD = 0.28;
      cartCollider.minX = x - halfW;
      cartCollider.maxX = x + halfW;
      cartCollider.minZ = z - halfD;
      cartCollider.maxZ = z + halfD;
    }
  }

  // 初始状态：hidden
  applyState(0);

  // 监听 gamingMode 事件
  if (typeof ctx.on === 'function') {
    ctx.on('gamingMode', (mode) => {
      targetT = mode === 'gaming' ? 1 : 0;
      animating = true;
    });
  }

  // 每帧动画（0.9s smoothstep）
  if (typeof ctx.onFrame === 'function') {
    ctx.onFrame((dt) => {
      if (!animating) return;
      const speed = 1 / 0.9; // 0.9s 完成
      const dir = targetT > animT ? 1 : -1;
      animT += dir * speed * dt;
      if (animT >= 1) { animT = 1; animating = false; pendingEnvUpdate = true; }
      if (animT <= 0) { animT = 0; animating = false; pendingEnvUpdate = true; }
      applyState(animT);
      if (pendingEnvUpdate && !animating) {
        pendingEnvUpdate = false;
        if (typeof ctx.requestEnvUpdate === 'function') ctx.requestEnvUpdate();
      }
    });
  }

  return group;
}

export default buildTvUnit;
