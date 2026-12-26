/**
 * 预设机位与视角配置 V3（单位：米；原点 = 房间内墙西北角地面，+x 东，+z 南，+y 上）
 * 包含 5 个主预设机位 + 2D 平面图与 V3 终审各家具专属聚焦机位
 * （西墙胡桃木矮边柜 + 黑铁高展示架玻璃手办格、和洋衣柜及柜顶堆叠、
 *   门后次净衣外套区 + 推车隐藏车库、拉出后的 27" 游戏推车与懒人沙发等）。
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
      name: '休闲游戏角',
      // V3：可同时看到 1.35m 高脚床、西墙竖版大海报、懒人沙发与拉出后的 27" 推车
      position: [2.35, 1.25, 2.30],
      target: [0.72, 0.92, 1.45],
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
      position: [2.35, 1.25, 2.30],
      target: [0.72, 0.92, 1.45],
    },
    tv: {
      presetId: 'bedTv',
      position: [2.35, 1.25, 2.30],
      target: [0.72, 0.92, 1.45],
    },
    tvUnit: {
      presetId: 'bedTv',
      position: [2.35, 1.25, 2.30],
      target: [0.72, 0.92, 1.45],
    },
    // 西墙胡桃木矮边柜 + 黑铁高展示架玻璃手办格全景特写
    westWall: {
      presetId: null,
      position: [2.05, 1.22, 2.25],
      target: [0.18, 1.02, 2.32],
    },
    ladderShelf: {
      presetId: null,
      position: [2.05, 1.22, 2.25],
      target: [0.18, 1.02, 2.32],
    },
    bookshelf: {
      presetId: null,
      position: [2.05, 1.22, 2.25],
      target: [0.18, 1.02, 2.32],
    },
    // 胡桃木推拉栅格门矮边柜 + 褶皱燕麦布罩黄铜台灯 + 错位画框特写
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
    // 旧杉木果箱 + 藤盖筐 + 木壳收音机 + 藍染挂布特写（V3 已删除 crateStack，仅保留别名兼容）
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
    // 衣柜顶部堆叠特写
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
    // V3 新增：坐懒人沙发看拉出的 27" 游戏推车特写
    gaming: {
      presetId: null,
      position: [1.88, 1.06, 2.66],
      target: [0.82, 0.92, 1.72],
    },
    gamingCart: {
      presetId: null,
      position: [1.88, 1.06, 2.66],
      target: [0.82, 0.92, 1.72],
    },
    beanbag: {
      presetId: null,
      position: [1.88, 1.06, 2.66],
      target: [0.82, 0.92, 1.72],
    },
    // V3 新增：东墙门后次净衣外套区 + 推车隐藏车库（布帘）
    coatDock: {
      presetId: null,
      position: [1.05, 1.15, 2.95],
      target: [2.48, 0.95, 3.45],
    },
    coatArea: {
      presetId: null,
      position: [1.05, 1.15, 2.95],
      target: [2.48, 0.95, 3.45],
    },
    cartDock: {
      presetId: null,
      position: [1.05, 1.15, 2.95],
      target: [2.48, 0.95, 3.45],
    },
    // V3 新增：西墙竖版胡桃木框日系大海报
    poster: {
      presetId: null,
      position: [1.62, 1.28, 0.72],
      target: [0.02, 1.27, 0.72],
    },
    // V3 新增：黑铁高展示架中层玻璃手办展示龛特写
    figureShelf: {
      presetId: null,
      position: [1.42, 1.18, 2.78],
      target: [0.20, 1.03, 2.78],
    },
    figures: {
      presetId: null,
      position: [1.42, 1.18, 2.78],
      target: [0.20, 1.03, 2.78],
    },
  },
};

export const cameras = CAMERAS;
export default CAMERAS;
