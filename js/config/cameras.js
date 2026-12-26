/**
 * 预设机位与视角配置 V2（单位：米；原点 = 房间内墙西北角地面，+x 东，+z 南，+y 上）
 * 包含 5 个主预设机位 + 2D 平面图与 V2 终审各家具专属聚焦机位（西墙三件套、和洋衣柜及柜顶堆叠等）。
 */

export const CAMERAS = {
  // 默认环绕中心与控制器参数
  orbit: {
    target: [1.385, 1.0, 2.175],
    minDistance: 0.75,
    maxDistance: 8.6,
    minPolarAngle: 0.08,
    maxPolarAngle: Math.PI * 0.488,
    dampingFactor: 0.075,
  },

  // 漫游参数
  roam: {
    eyeHeight: 1.55,
    radius: 0.20,
    walkSpeed: 1.85,
    sprintMultiplier: 1.75,
    spawnPosition: [1.58, 1.55, 2.48],
    spawnYaw: 0.48,
    spawnPitch: -0.05,
  },

  // FOV 规则：桌面 70，手机竖屏 80
  fov: {
    desktop: 70,
    mobilePortrait: 80,
  },

  // 平滑飞行时长（秒）
  flyDuration: 1.2,

  // 5 个核心预设机位（UI 快捷栏展示顺序）
  presets: [
    {
      id: 'door',
      name: '门口全景',
      position: [2.22, 1.52, 2.52],
      target: [0.96, 1.04, 1.42],
    },
    {
      id: 'bedTv',
      name: '床上看电视',
      position: [2.28, 1.06, 0.84],
      target: [0.16, 0.86, 0.74],
    },
    {
      id: 'desk',
      name: '书桌一角',
      position: [1.78, 1.42, 2.28],
      target: [0.82, 1.12, 4.02],
    },
    {
      id: 'bay',
      name: '飘窗回望',
      // V2 齐平百叶在 z=-0.028，机位置于 z=0.16 室内侧确保齐平/内嵌两档均无遮挡
      position: [1.38, 1.32, 0.16],
      target: [1.38, 1.04, 3.05],
    },
    {
      id: 'overview',
      name: '俯瞰',
      position: [2.88, 5.15, 5.15],
      target: [1.385, 0.75, 2.05],
    },
  ],

  // 2D 平面图家具点击与终审特写专属聚焦机位（支持别名映射）
  targets: {
    door: {
      presetId: 'door',
      position: [2.22, 1.52, 2.52],
      target: [0.96, 1.04, 1.42],
    },
    bed: {
      presetId: 'door',
      position: [1.38, 1.48, 2.76],
      target: [1.74, 0.68, 0.80],
    },
    bedTv: {
      presetId: 'bedTv',
      position: [2.28, 1.06, 0.84],
      target: [0.16, 0.86, 0.74],
    },
    tv: {
      presetId: 'bedTv',
      position: [2.28, 1.06, 0.84],
      target: [0.16, 0.86, 0.74],
    },
    tvUnit: {
      presetId: 'bedTv',
      position: [2.28, 1.06, 0.84],
      target: [0.16, 0.86, 0.74],
    },
    // 西墙三件套全景特写（斗柜 + 梯形细柱层架 + 木箱堆叠，对应 V2 §9 #8）
    westWall: {
      presetId: null,
      position: [2.24, 1.26, 2.56],
      target: [0.20, 1.02, 2.56],
    },
    ladderShelf: {
      presetId: null,
      position: [2.24, 1.26, 2.56],
      target: [0.20, 1.02, 2.56],
    },
    bookshelf: {
      presetId: null,
      position: [2.24, 1.26, 2.56],
      target: [0.20, 1.02, 2.56],
    },
    // 中古斗柜 + 斗柜台灯 + 错位画框特写
    chest: {
      presetId: null,
      position: [1.88, 1.22, 2.04],
      target: [0.20, 0.96, 1.83],
    },
    tansu: {
      presetId: null,
      position: [1.88, 1.22, 2.04],
      target: [0.20, 0.96, 1.83],
    },
    chestLamp: {
      presetId: null,
      position: [1.88, 1.22, 2.04],
      target: [0.20, 1.06, 1.76],
    },
    // 旧杉木果箱 + 藤盖筐 + 木壳收音机 + 藍染挂布特写
    crates: {
      presetId: null,
      position: [1.76, 1.16, 3.16],
      target: [0.20, 0.88, 3.36],
    },
    crateStack: {
      presetId: null,
      position: [1.76, 1.16, 3.16],
      target: [0.20, 0.88, 3.36],
    },
    woodCrates: {
      presetId: null,
      position: [1.76, 1.16, 3.16],
      target: [0.20, 0.88, 3.36],
    },
    desk: {
      presetId: 'desk',
      position: [1.78, 1.42, 2.28],
      target: [0.82, 1.12, 4.02],
    },
    chair: {
      presetId: 'desk',
      position: [1.78, 1.42, 2.28],
      target: [0.82, 1.12, 4.02],
    },
    // 东墙 1.80m 和洋折衷衣柜 + 柜顶日杂堆叠
    oshiire: {
      presetId: null,
      position: [0.86, 1.42, 2.56],
      target: [2.46, 1.28, 3.69],
    },
    wardrobe: {
      presetId: null,
      position: [0.86, 1.42, 2.56],
      target: [2.46, 1.28, 3.69],
    },
    wayoWardrobe: {
      presetId: null,
      position: [0.86, 1.42, 2.56],
      target: [2.46, 1.28, 3.69],
    },
    // 衣柜顶部堆叠特写（对应 V2 §9 #7）
    wardrobeTop: {
      presetId: null,
      position: [1.24, 1.86, 2.82],
      target: [2.48, 1.98, 3.74],
    },
    nightstand: {
      presetId: null,
      position: [1.45, 1.22, 2.15],
      target: [2.52, 0.62, 1.80],
    },
    bay: {
      presetId: 'bay',
      position: [1.38, 1.32, 0.16],
      target: [1.38, 1.04, 3.05],
    },
    bayWindow: {
      presetId: 'bay',
      position: [1.38, 1.26, 1.85],
      target: [1.38, 1.36, -0.22],
    },
    bayCushion: {
      presetId: 'bay',
      position: [1.38, 1.26, 1.85],
      target: [1.38, 1.36, -0.22],
    },
    plant_large: {
      presetId: 'desk',
      position: [1.32, 1.32, 2.68],
      target: [2.01, 0.72, 4.04],
    },
    rug: {
      presetId: 'door',
      position: [2.22, 1.52, 2.52],
      target: [1.25, 0.35, 2.55],
    },
    pendant: {
      presetId: 'door',
      position: [2.22, 1.52, 2.52],
      target: [1.40, 2.15, 2.20],
    },
    overview: {
      presetId: 'overview',
      position: [2.88, 5.15, 5.15],
      target: [1.385, 0.75, 2.05],
    },
  },
};

export const cameras = CAMERAS;
export default CAMERAS;
