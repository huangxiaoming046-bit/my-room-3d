/**
 * Color palette, architectural wall schemes (A / B / C), interactive panel overrides,
 * and 2D floorplan color tokens for 「我的房间」 (Japanese Classical · Zakka style).
 *
 * All HEX values are calibrated sRGB values from Design Plan §2.1, §2.2, §2.3.
 */

// §2.1 Whole-house color card samples (sRGB)
export const COLOR_CARD = Object.freeze({
  offwhite: '#E0DDD7',        // 米白（全屋色卡原色）
  goldenTeak: '#985D2F',      // 金柚木
  teak: '#BD733D',            // 柚木色
  honey: '#D99647',           // 蜂蜜色
  aaltoBlueLight: '#1693CD',  // 阿尔托蓝（浅）
  aaltoBlueDark: '#2A4D95',   // 阿尔托蓝（深）
  teakBrown: '#5F3917',       // 柚木棕
  navy: '#202C49',            // 深海蓝
  mistyBlueGray: '#797470',   // 云雾蓝灰
  lakeBlueGray: '#5F6669',    // 灰湖蓝
});

// §2.2 Room palette (Japanese Classical · Zakka refined edition)
export const ROOM_COLORS = Object.freeze({
  // Primary 60%: Walls & Ceiling
  wallWarmOffwhite: '#E9E2D2', // 暖米白（比色卡米白更暖）
  ceilingOffwhite: '#ECE6D8',  // 顶面暖米白（略提亮 1.5% 防压抑）
  wallOliveKhaki: '#8B8566',   // 方案 B 橄榄卡其墙面

  // Wood 25%: Floor / Casework / Trim & Solid Furniture
  floorTeak: '#6A4222',        // 地板柚木棕（比色卡提亮，防小房间发闷）
  cabinetGoldenTeak: '#985D2F',// 柜体金柚木（默认）
  woodTeak: '#BD733D',         // 柚木色（面板可切换）
  woodHoney: '#D99647',        // 蜂蜜色（面板可切换 / 小物）
  trimTeakBrown: '#5F3917',    // 书桌 / 床架 / 门窗框 / 踢脚顶角長押线条

  // Secondary 10%: Bedding & Soft Furnishings
  olive: '#7D8458',            // 橄榄绿（主被子 / 条纹床品）
  matcha: '#A3A77E',           // 抹茶绿
  oat: '#D8CBB3',              // 燕麦色（亚麻飘窗垫 / 床品可切换）
  stripeCream: '#ECE5D5',      // 条纹布米白底

  // Accent 5%: Pillows / Rug / Zakka Goods
  navy: '#202C49',             // 深海蓝（抱枕 / 地毯 / 床品可切换）
  honey: '#D99647',            // 蜂蜜色（抱枕 / 小物）
  rattan: '#B98E58',           // 藤编（双层藤编吊灯 / 收纳藤筐）
  rustRed: '#944835',          // 铁锈红（复古波斯地毯主纹）

  // Other Material Colors
  lacquerOffwhite: '#EAE4D7',  // 书架米白竖隔板 / 洞洞板烤漆
  washi: '#EFE8DA',            // 押入れ襖推拉门和纸 / 灯罩 / 书页
  cork: '#A87A4E',             // 软木照片墙
  leatherTan: '#96633C',       // 棕褐鞍皮（镀铬扶手椅坐垫）
  blackIron: '#2A2A2A',        // 黑铁 / 哑光黑金属框
  chrome: '#E8ECEF',           // 镀铬管件（U 形床脚 / 椅架）
  plasticWhite: '#F0ECE2',     // 白色收纳盒 / 主机外壳
  ceramicWhite: '#F2EDE2',     // 粗陶 / 陶瓷白（花瓶 / 蘑菇灯 / 陶盆）
  screenBlack: '#060709',      // 电视 / 显示器熄屏深黑（防白雾泛灰）
  glassClear: '#22282A',       // 清玻暗底（消除乳白漫反射，靠高光反射显形）
  glassFluted: '#282420',      // 长虹玻璃暗暖底（消除白雾塑料感，透出柜内阴影）
  plantLeaf: '#3F6334',        // 绿植叶片 / 万年历深绿
  soil: '#3B2C20',             // 盆土深褐
  blindCream: '#E8E0CF',       // 方案 A 暖米白木百叶
  blindVintageTeak: '#C2925E', // 方案 B 复古浅柚木百叶
  blindGoldenTeak: '#A66B3A',  // 方案 C 金柚木百叶
});

// §2.3 Three Wall Schemes (A / B / C) switchable in real time
export const WALL_SCHEMES = Object.freeze({
  A: Object.freeze({
    id: 'A',
    label: 'A · 米白 + 柚木线条',
    shortLabel: '米白柚木',
    description: '暖米白哑光墙面，配柚木棕踢脚线、顶角线与 y=1.95 日式長押腰线',
    wallColor: ROOM_COLORS.wallWarmOffwhite,
    wallLowerMode: 'paint',
    wallLowerColor: ROOM_COLORS.wallWarmOffwhite,
    ceilingMode: 'paint',
    ceilingColor: ROOM_COLORS.ceilingOffwhite,
    trimColor: ROOM_COLORS.trimTeakBrown,
    blindColor: ROOM_COLORS.blindCream,
  }),
  B: Object.freeze({
    id: 'B',
    label: 'B · 橄榄卡其 · 古旧日杂',
    shortLabel: '橄榄卡其',
    description: '古旧橄榄卡其墙面 (#8B8566)，顶面改金柚木木条吊顶，浓郁日杂感',
    wallColor: ROOM_COLORS.wallOliveKhaki,
    wallLowerMode: 'paint',
    wallLowerColor: ROOM_COLORS.wallOliveKhaki,
    ceilingMode: 'wood',
    ceilingColor: ROOM_COLORS.cabinetGoldenTeak,
    trimColor: ROOM_COLORS.trimTeakBrown,
    blindColor: ROOM_COLORS.blindVintageTeak,
  }),
  C: Object.freeze({
    id: 'C',
    label: 'C · 木护墙板 + 米白',
    shortLabel: '木护墙板',
    description: '下半 y 0→0.95 金柚木竖向 V 缝护墙板 + 柚木棕压条，上半暖米白',
    wallColor: ROOM_COLORS.wallWarmOffwhite,
    wallLowerMode: 'wainscot',
    wallLowerColor: ROOM_COLORS.cabinetGoldenTeak,
    ceilingMode: 'paint',
    ceilingColor: ROOM_COLORS.ceilingOffwhite,
    trimColor: ROOM_COLORS.trimTeakBrown,
    blindColor: ROOM_COLORS.blindGoldenTeak,
  }),
});

// §4 Interactive control panel material overrides (synced with UI event 'materialOverride')
export const MATERIAL_OVERRIDES = Object.freeze({
  bedding: Object.freeze({
    group: 'bedding',
    label: '床品颜色',
    default: 'olive',
    options: Object.freeze([
      Object.freeze({
        id: 'olive',
        label: '橄榄绿',
        color: '#7D8458',
        stripePrimary: '#7D8458',
        stripeSecondary: '#ECE5D5',
        sheenColor: '#B5BC92',
      }),
      Object.freeze({
        id: 'oat',
        label: '燕麦色',
        color: '#D8CBB3',
        stripePrimary: '#B3A184',
        stripeSecondary: '#F1ECE0',
        sheenColor: '#EFE7D8',
      }),
      Object.freeze({
        id: 'navy',
        label: '深海蓝',
        color: '#202C49',
        stripePrimary: '#29385B',
        stripeSecondary: '#EAE3D4',
        sheenColor: '#1E2C50',
      }),
    ]),
    byId: Object.freeze({
      olive: {
        id: 'olive',
        label: '橄榄绿',
        color: '#7D8458',
        stripePrimary: '#7D8458',
        stripeSecondary: '#ECE5D5',
        sheenColor: '#B5BC92',
      },
      oat: {
        id: 'oat',
        label: '燕麦色',
        color: '#D8CBB3',
        stripePrimary: '#B3A184',
        stripeSecondary: '#F1ECE0',
        sheenColor: '#EFE7D8',
      },
      navy: {
        id: 'navy',
        label: '深海蓝',
        color: '#202C49',
        stripePrimary: '#29385B',
        stripeSecondary: '#EAE3D4',
        sheenColor: '#1E2C50',
      },
    }),
  }),

  cabinet: Object.freeze({
    group: 'cabinet',
    label: '柜体木色',
    default: 'golden_teak',
    options: Object.freeze([
      Object.freeze({
        id: 'golden_teak',
        label: '金柚木',
        color: '#985D2F',
      }),
      Object.freeze({
        id: 'teak',
        label: '柚木色',
        color: '#BD733D',
      }),
      Object.freeze({
        id: 'honey',
        label: '蜂蜜色',
        color: '#D99647',
      }),
    ]),
    byId: Object.freeze({
      golden_teak: { id: 'golden_teak', label: '金柚木', color: '#985D2F' },
      teak: { id: 'teak', label: '柚木色', color: '#BD733D' },
      honey: { id: 'honey', label: '蜂蜜色', color: '#D99647' },
    }),
  }),
});

// 2D SVG Floorplan semantic color tokens (derived directly from real room palette)
export const PLAN_2D_COLORS = Object.freeze({
  background: '#F5F0E5',
  floor: '#C9AE8C',
  floorHallway: '#DFD6C5',
  wallFill: '#5F3917',
  wallStroke: '#3D240E',
  windowFill: '#CFE0E3',
  windowFrame: '#5F3917',
  doorLeaf: '#985D2F',
  doorArc: '#8C6D4F',
  bedFrame: '#5F3917',
  mattress: '#ECE5D5',
  bedding: '#7D8458',
  pillow: '#A3A77E',
  pillowNavy: '#202C49',
  pillowHoney: '#D99647',
  tvCabinet: '#985D2F',
  tv: '#2A2A2A',
  bookshelf: '#985D2F',
  desk: '#5F3917',
  chair: '#96633C',
  wardrobe: '#EFE8DA',
  wardrobeFrame: '#5F3917',
  nightstand: '#5F3917',
  bayCushion: '#D8CBB3',
  rug: '#944835',
  rugBorder: '#202C49',
  pendant: '#B98E58',
  plant: '#4F7440',
  labelText: '#3F2712',
  dimLine: '#7A6248',
});

export const PALETTE = Object.freeze({
  // Structured sections
  card: COLOR_CARD,
  swatches: COLOR_CARD,
  room: ROOM_COLORS,
  colors: {
    ...COLOR_CARD,
    ...ROOM_COLORS,
  },
  wallSchemes: WALL_SCHEMES,
  overrides: MATERIAL_OVERRIDES,
  plan2d: PLAN_2D_COLORS,

  // Convenient top-level aliases so any consumer lookup resolves directly
  ...COLOR_CARD,
  ...ROOM_COLORS,
  wall: ROOM_COLORS.wallWarmOffwhite,
  ceiling: ROOM_COLORS.ceilingOffwhite,
  floor: ROOM_COLORS.floorTeak,
  cabinet: ROOM_COLORS.cabinetGoldenTeak,
  trim: ROOM_COLORS.trimTeakBrown,
  bedding: ROOM_COLORS.olive,
});

export default PALETTE;
