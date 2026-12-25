// 木作柜体与书桌区配置（单位：米；原点 = 西北角地面，+x 东，+z 南，+y 上）
// 所有坐标严格遵守设计方案第 1.2 节硬性约束，同时供 ui/2D 平面图读取。

export const caseworkConfig = {
  // 电视矮柜（西墙北段）
  tvUnit: {
    id: 'tvUnit',
    name: '电视矮柜',
    label: '电视柜',
    minX: 0.0,
    maxX: 0.32,
    minZ: 0.12,
    maxZ: 1.32,
    height: 0.52,
    matKey: 'wood_golden_teak',
    camera: 'tv',
    bays: 4, // 3 扇长虹玻璃门 + 南侧 1 开放格
  },

  // 43 寸壁挂电视
  tv: {
    id: 'tv43',
    name: '43寸电视',
    width: 0.96,    // 沿 Z 方向
    height: 0.56,   // 沿 Y 方向
    depth: 0.03,    // 沿 X 方向
    centerZ: 0.72,
    bottomY: 0.98,
    mountX: 0.025,
  },

  // 西墙通顶书架 + 下柜
  bookshelf: {
    id: 'bookshelf',
    name: '通顶书架',
    label: '通顶书架',
    minX: 0.0,
    maxX: 0.36,
    minZ: 1.45,
    maxZ: 3.70,
    height: 2.75,
    lowerHeight: 0.85,
    dividerThickness: 0.025,
    shelfThickness: 0.026,
    bays: 3,
    shelfYs: [1.25, 1.62, 2.00, 2.38],
    matKey: 'wood_golden_teak',
    camera: 'desk',
  },

  // 南墙实木书桌
  desk: {
    id: 'desk',
    name: '书桌',
    label: '书桌',
    minX: 0.0,
    maxX: 1.85,
    minZ: 3.73,
    maxZ: 4.35,
    height: 0.74,
    topThickness: 0.035,
    matKey: 'wood_teak_brown',
    camera: 'desk',
  },

  // 桌上南墙收纳（洞洞板 / 层板 / 万年历 / 黑框画）
  deskWall: {
    pegboard: {
      minX: 0.45,
      maxX: 1.21,
      minY: 1.05,
      maxY: 1.61,
    },
    shelvesY: [1.75, 2.20],
    calendar: {
      minX: 1.27,
      maxX: 1.61,
      minY: 1.16,
      maxY: 1.64,
    },
    frameArt: {
      minX: 1.65,
      maxX: 1.97,
      minY: 1.26,
      maxY: 1.58,
    },
  },

  // 镀铬扶手椅
  chair: {
    id: 'chair',
    name: '镀铬扶手椅',
    label: '书桌椅',
    x: 0.90,
    z: 3.45,
    radius: 0.28,
    minX: 0.62,
    maxX: 1.18,
    minZ: 3.17,
    maxZ: 3.73,
    height: 0.84,
    rotationY: -0.16, // 面向南（+z），略微自然偏转
    matKey: 'leather_tan',
    camera: 'desk',
  },

  // 东墙南段 押入れ衣柜
  oshiire: {
    id: 'oshiire',
    name: '押入れ衣柜',
    label: '押入れ衣柜',
    minX: 2.17,
    maxX: 2.77,
    minZ: 3.03,
    maxZ: 4.35,
    height: 2.75,
    lowerTopY: 2.05,
    tenbukuroBottomY: 2.10,
    midShelfY: 0.85,
    matKey: 'washi_paper',
    frameMatKey: 'wood_teak_brown',
    camera: 'door',
  },

  // 床头柜（东墙床南侧）
  nightstand: {
    id: 'nightstand',
    name: '床头柜',
    label: '床头柜',
    minX: 2.33,
    maxX: 2.77,
    minZ: 1.62,
    maxZ: 2.02,
    height: 0.50,
    matKey: 'wood_teak_brown',
    camera: 'bay',
  },
};

// 供 2D 平面图与碰撞体统一读取的家具列表
caseworkConfig.items = [
  {
    id: 'tvUnit',
    name: '电视矮柜',
    label: '电视柜',
    minX: caseworkConfig.tvUnit.minX,
    maxX: caseworkConfig.tvUnit.maxX,
    minZ: caseworkConfig.tvUnit.minZ,
    maxZ: caseworkConfig.tvUnit.maxZ,
    height: caseworkConfig.tvUnit.height,
    matKey: 'wood_golden_teak',
    camera: 'tv',
    shape: 'rect',
    collider: true,
  },
  {
    id: 'bookshelf',
    name: '通顶书架',
    label: '通顶书架',
    minX: caseworkConfig.bookshelf.minX,
    maxX: caseworkConfig.bookshelf.maxX,
    minZ: caseworkConfig.bookshelf.minZ,
    maxZ: caseworkConfig.bookshelf.maxZ,
    height: caseworkConfig.bookshelf.height,
    matKey: 'wood_golden_teak',
    camera: 'desk',
    shape: 'rect',
    collider: true,
  },
  {
    id: 'desk',
    name: '书桌',
    label: '书桌',
    minX: caseworkConfig.desk.minX,
    maxX: caseworkConfig.desk.maxX,
    minZ: caseworkConfig.desk.minZ,
    maxZ: caseworkConfig.desk.maxZ,
    height: caseworkConfig.desk.height,
    matKey: 'wood_teak_brown',
    camera: 'desk',
    shape: 'rect',
    collider: true,
  },
  {
    id: 'chair',
    name: '镀铬扶手椅',
    label: '椅',
    minX: caseworkConfig.chair.minX,
    maxX: caseworkConfig.chair.maxX,
    minZ: caseworkConfig.chair.minZ,
    maxZ: caseworkConfig.chair.maxZ,
    height: caseworkConfig.chair.height,
    matKey: 'leather_tan',
    camera: 'desk',
    shape: 'chair',
    collider: true,
  },
  {
    id: 'oshiire',
    name: '押入れ衣柜',
    label: '押入れ衣柜',
    minX: caseworkConfig.oshiire.minX,
    maxX: caseworkConfig.oshiire.maxX,
    minZ: caseworkConfig.oshiire.minZ,
    maxZ: caseworkConfig.oshiire.maxZ,
    height: caseworkConfig.oshiire.height,
    matKey: 'washi_paper',
    camera: 'door',
    shape: 'rect',
    collider: true,
  },
  {
    id: 'nightstand',
    name: '床头柜',
    label: '床头柜',
    minX: caseworkConfig.nightstand.minX,
    maxX: caseworkConfig.nightstand.maxX,
    minZ: caseworkConfig.nightstand.minZ,
    maxZ: caseworkConfig.nightstand.maxZ,
    height: caseworkConfig.nightstand.height,
    matKey: 'wood_teak_brown',
    camera: 'bay',
    shape: 'rect',
    collider: true,
  },
];

export default caseworkConfig;
