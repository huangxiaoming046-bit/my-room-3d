/**
 * Color palette, architectural wall schemes (A / B / C), interactive panel overrides,
 * V2 five-tier wood hierarchy, and 2D floorplan color tokens for 「我的房间」 V2
 * (Showa Vintage · Taisho Romantic · Japanese Zakka style).
 *
 * All HEX values are calibrated sRGB values from Design Plan V1 (§2) & V2 (§4).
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

// §2.2 & V2 §4.1–4.3 Room palette (5-tier wood hierarchy + vintage zakka materials)
export const ROOM_COLORS = Object.freeze({
  // Primary 60%: Shikkui Plaster Walls & Ceiling
  wallWarmOffwhite: '#E9E2D2', // 暖米白漆喰墙面
  ceilingOffwhite: '#ECE6D8',  // 顶面暖米白
  wallOliveKhaki: '#8B8566',   // 方案 B 橄榄卡其墙面

  // V2 §4.1 Five-Tier Wood Hierarchy (T1 darkest -> T4 weathered + floor)
  trimTeakBrown: '#5F3917',    // T1 柚木棕（長押/线条/门/书桌/床架/中古斗柜/衣柜框与天板/木壳收音机）
  cabinetGoldenTeak: '#985D2F',// T2 金柚木（电视矮柜/和洋衣柜侧板与抽屉；去橙细纹旧漆面）
  woodOakNatural: '#B07E4F',   // T3 中古栎木（梯形细柱层架/壁挂 B 小画框）
  woodAgedCedar: '#B39472',    // T4 旧杉木（青森苹果木箱/柜顶茶箱）
  woodAgedCedarLate: '#8A6A4A',// T4 旧杉木晚材色
  floorTeak: '#6A4222',        // 地板柚木棕（120×900mm 错缝）
  woodTeak: '#BD733D',         // 柚木色（面板柜体可切换）
  woodHoney: '#D99647',        // 蜂蜜色（面板柜体可切换 / 小物）

  // Secondary 10%: Bedding & Antique Textiles
  olive: '#7D8458',            // 橄榄绿（主被子 / 条纹床品）
  matcha: '#A3A77E',           // 抹茶绿
  oat: '#D8CBB3',              // 燕麦色（飘窗亚麻垫 / 斗柜台灯褶皱布罩 / 床品可切换）
  stripeCream: '#ECE5D5',      // 条纹布米白底
  fabricIndigo: '#2E3F5C',     // V2 藍染古布（長押挂布 / 柜顶包袱 / 木箱叠毯）
  fabricIndigoSheen: '#4A5F82',// 藍染古布微光泽色
  sashikoStitch: '#D8D2C4',    // 刺子绣米白短虚线

  // Accent 5%: Pillows / Rug / Zakka Goods
  navy: '#202C49',             // 深海蓝（靠窗抱枕 / 地毯 / 床品可切换）
  honey: '#D99647',            // 蜂蜜色（靠窗抱枕）
  rattan: '#B98E58',           // T5 藤编（双层藤编吊灯 / 藤盖筐 / 柜顶藤箱）
  paperKraft: '#B08960',       // T5 牛皮纸（柜顶麻绳牛皮纸盒）
  rustRed: '#944835',          // 铁锈红（复古波斯地毯主纹）
  stampBrickRed: '#9E3B2E',    // 果箱褪色砖红戳记色

  // Metals, Leathers, Papers, Ceramics & Botanicals
  metalBrass: '#B08D57',       // V2 复古温润黄铜（引手/吊环/锁片/長押钩/台灯杆/皮箱包角/百叶转棒）
  metalBrassPatina: '#6E5631', // 黄铜 20% 低频氧化暗斑
  blackIron: '#2A2A2A',        // 黑铁（中古斗柜吊环拉手与隅金具 / 画框 / 显示器支架）
  chrome: '#E8ECEF',           // 镀铬（仅保留在床 U 形管脚与书桌椅）
  leatherTan: '#96633C',       // 棕褐鞍皮（书桌椅坐垫）
  leatherCognac: '#8A4E2A',    // V2 干邑旧皮（柜顶复古皮箱）
  leatherCognacWorn: '#A86A3E',// 干邑旧皮磨浅棱边色
  washi: '#EDE4D1',            // V2 调暖和纸（#EFE8DA -> #EDE4D1，含细楮皮纤维与 6% 七宝唐紙暗纹）
  lacquerOffwhite: '#EAE4D7',  // 洞洞板 / 局部暗藏背衬米白漆
  cork: '#A87A4E',             // 软木照片墙
  plasticWhite: '#F0ECE2',     // 白色主机 / 路由器等小电器外壳
  ceramicWhite: '#F2EDE2',     // 粗陶白（花瓶 / 蘑菇灯底座）
  ceramicAmber: '#7A4321',     // V2 飴釉陶主色（柜顶垂枝绿植盆 / 斗柜小杯 / 层架多肉盆）
  ceramicAmberFlow: '#A86A34', // 飴釉流淌亮琥珀色
  ceramicAmberClay: '#C9B59A', // 飴釉口沿露胎色
  screenBlack: '#060709',      // 电视 / 显示器低反光防眩深黑
  glassClear: '#22282A',       // 清玻暗晶底（高光反射显形）
  glassFluted: '#282420',      // 长虹玻璃暗暖烟底（透出柜内纵深阴影）
  plantLeaf: '#3F6334',        // 绿植叶片 / 万年历深绿
  soil: '#3B2C20',             // 盆土深褐
  blindCream: '#E8E0CF',       // 方案 A 暖米白木百叶
  blindVintageTeak: '#C2925E', // 方案 B 复古浅柚木百叶
  blindGoldenTeak: '#A66B3A',  // 方案 C 金柚木百叶
});

// V2 §4.3 Vintage muted book spine palette (ochre, moss, dark indigo, aged cream, brick red)
export const VINTAGE_BOOK_SPINES = Object.freeze([
  '#9A6A3A', // 赭石
  '#3E4A3A', // 墨绿
  '#2B3448', // 藏青
  '#D9CCB0', // 旧米
  '#8E3E2C', // 砖红
  '#6E533B', // 胡桃褐
  '#5C6348', // 旧苔绿
  '#463F38', // 炭褐
  '#B59B78', // 牛皮卡其
]);

// §2.3 Three Wall Schemes (A / B / C) switchable in real time
export const WALL_SCHEMES = Object.freeze({
  A: Object.freeze({
    id: 'A',
    label: 'A · 米白 + 柚木线条',
    shortLabel: '米白柚木',
    description: '暖米白漆喰墙面，配柚木棕踢脚线、顶角线与贯通 y=1.95 日式長押腰线',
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
    description: '古旧橄榄卡其墙面 (#8B8566)，顶面改金柚木木条吊顶，浓郁昭和日杂感',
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
    description: '下半 y 0→0.95 金柚木竖向 V 缝护墙板 + 柚木棕压条，上半暖米白漆喰',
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

// 2D SVG Floorplan semantic color tokens (updated for V2 5-tier wood & freestanding pieces)
export const PLAN_2D_COLORS = Object.freeze({
  background: '#F5F0E5',
  floor: '#C9AE8C',
  floorHallway: '#DFD6C5',
  wallFill: '#5F3917',
  wallStroke: '#3D240E',
  windowFill: '#CFE0E3',
  windowFrame: '#5F3917',
  blindLine: '#8C6D4F',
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
  tansuChest: '#5F3917',       // V2 中古斗柜 (T1 柚木棕)
  ladderShelf: '#B07E4F',      // V2 梯形细柱层架 (T3 中古栎木)
  woodCrate: '#B39472',        // V2 旧杉木箱堆叠 (T4 旧杉木)
  bookshelf: '#B07E4F',        // V1 fallback alias -> T3 oak
  desk: '#5F3917',
  chair: '#96633C',
  wardrobe: '#EDE4D1',         // V2 和洋折衷衣柜和纸襖面
  wardrobeFrame: '#5F3917',
  wardrobeBody: '#985D2F',
  suitcase: '#8A4E2A',
  kraftBox: '#B08960',
  brass: '#B08D57',
  indigoCloth: '#2E3F5C',
  amberCeramic: '#7A4321',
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
  card: COLOR_CARD,
  swatches: COLOR_CARD,
  room: ROOM_COLORS,
  bookSpines: VINTAGE_BOOK_SPINES,
  colors: {
    ...COLOR_CARD,
    ...ROOM_COLORS,
  },
  wallSchemes: WALL_SCHEMES,
  overrides: MATERIAL_OVERRIDES,
  plan2d: PLAN_2D_COLORS,

  // Top-level convenience aliases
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
