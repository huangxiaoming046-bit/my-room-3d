/**
 * Softgoods configuration — V3 coordinates strictly follow 设计方案.md & 设计方案-v3.md.
 * Units: meters. Origin = NW corner floor (x: East 0..2.77, z: South 0..4.35, y: Up 0..2.75).
 */
export const SOFT = {
  bed: {
    id: 'bed',
    label: '床 1.35×2.0',
    cameraId: 'bedTv',
    colorKey: 'fabric_olive',
    // V3 hard constraint: x 0.72->2.75 (2.03m), z 0.02->1.37 (1.35m) high-leg slatted bed
    minX: 0.72,
    maxX: 2.75,
    minZ: 0.02,
    maxZ: 1.37,
    width: 2.03,
    depth: 1.35,
    frameBottomY: 0.20,
    frameTopY: 0.31,
    mattress: {
      minX: 0.74,
      maxX: 2.72,
      minZ: 0.04,
      maxZ: 1.35,
      length: 1.98,
      width: 1.31,
      height: 0.22,
      bottomY: 0.26,
      topY: 0.48,
    },
    duvet: {
      headX: 2.02,
      footX: 0.74,
      northZ: 0.04,
      southZ: 1.35,
      thickness: 0.032,
    },
    pillows: [
      { x: 2.43, z: 0.38, w: 0.42, d: 0.60, h: 0.155, rotY: 0.06, tiltZ: 0.20 },
      { x: 2.42, z: 0.98, w: 0.42, d: 0.60, h: 0.155, rotY: -0.05, tiltZ: 0.18 },
    ],
    // V3: north-most point strictly z >= +0.04 so cushions never clip flush blinds at z=-0.0155
    accentPillows: [
      { x: 1.28, z: 0.22, w: 0.43, d: 0.41, h: 0.175, mat: 'fabric_navy', rotY: 0.22, tiltX: -0.42 },
      { x: 1.56, z: 0.35, w: 0.38, d: 0.35, h: 0.160, mat: 'fabric_honey', rotY: -0.34, tiltX: -0.52 },
    ],
    // V3: under-bed storage boxes (y 0..0.19 clear zone)
    underBedBoxes: [
      { minX: 1.02, maxX: 1.62, minZ: 0.16, maxZ: 0.62, height: 0.17, mat: 'rattan_weave' },
      { minX: 1.72, maxX: 2.32, minZ: 0.16, maxZ: 0.62, height: 0.17, mat: 'fabric_linen_oat' },
    ],
  },

  // V2 §5.1 & §5.2: Flush wall mount (default z=-0.028) or inset bay mount (z=-0.66),
  // full drop range y 2.10 (retracted) -> 0.509 (full drop sitting on sill y=0.50).
  blinds: {
    id: 'blinds',
    label: '木百叶帘',
    minX: 0.68,
    maxX: 2.07,
    centerX: 1.375,
    width: 1.39,
    valanceWidth: 1.406, // x 0.672->2.078
    flushZ: -0.028,
    insetZ: -0.66,
    z: -0.028, // canonical default z (flush) for 2D plan reference
    defaultMount: 'flush',
    topY: 2.35, // headrail top flush against bay alcove top y=2.35
    retractedBottomY: 2.10, // drop = 0
    fullDropBottomY: 0.509, // drop = 1 (bottom face touches y=0.500 sill)
    defaultDrop: 1.0,
    slatWidth: 0.025,
    slatThickness: 0.0028,
    slatPitch: 0.026,
    stackStep: 0.00285,
    defaultTilt: 35,
  },

  // V2 §5.1: bay window cushion & all sill items pulled back to z <= -0.07
  bayWindow: {
    id: 'bayWindow',
    label: '飘窗',
    cameraId: 'bayWindow',
    colorKey: 'fabric_linen_oat',
    minX: 0.67,
    maxX: 2.08,
    minZ: -0.78,
    maxZ: 0.0,
    sillY: 0.50,
    cushion: {
      // Leaves west wood sill x 0.69->0.96 open for pothos & ceramic vase; maxZ=-0.07 clears flush blinds
      minX: 0.98,
      maxX: 2.03,
      minZ: -0.58,
      maxZ: -0.07,
      thickness: 0.062,
    },
    vase: { x: 0.85, z: -0.18, y: 0.50 },
    books: { x: 1.80, z: -0.29, y: 0.562 },
    accentCushion: { x: 1.92, z: -0.43, y: 0.562 },
  },

  rug: {
    id: 'rug',
    label: '复古地毯',
    colorKey: 'rug_vintage',
    // Hard constraint: x 0.55->1.95, z 1.75->3.55
    minX: 0.55,
    maxX: 1.95,
    minZ: 1.75,
    maxZ: 3.55,
    width: 1.40,
    depth: 1.80,
    thickness: 0.010,
    fringeLength: 0.045,
  },

  pendant: {
    id: 'pendant',
    label: '藤编吊灯',
    colorKey: 'rattan_weave',
    x: 1.40,
    z: 2.20,
    bottomY: 2.05,
    height: 0.45,
    diameter: 0.42,
    ceilingY: 2.75,
    anchorY: 2.24,
  },

  nightLamp: {
    id: 'nightLamp',
    label: '床头蘑菇灯',
    // V3: nightstand occupies x 2.35->2.77, z 1.44->1.84, top y=0.50
    x: 2.55,
    z: 1.60,
    baseY: 0.50,
    height: 0.27,
    shadeRadius: 0.108,
    anchorY: 0.66,
  },

  // V3.3: Vintage chest table lamp (brass stem + pleated oatmeal fabric shade)
  // Chest top y=0.80, x 0.02..0.36, z 1.62..2.42
  chestLamp: {
    id: 'chestLamp',
    label: '斗柜台灯',
    x: 0.19,
    z: 1.78,
    baseY: 0.80,
    totalHeight: 0.42,
    shadeBottomY: 0.98,
    shadeTopY: 1.22,
    shadeBottomRadius: 0.13,
    shadeTopRadius: 0.095,
    anchorY: 1.12,
  },

  // V3 §7: Deep-sea-blue corduroy beanbag sofa (Togo-style), synced with gaming cart
  beanbag: {
    id: 'beanbag',
    label: '懒人沙发',
    colorKey: 'fabric_navy',
    matKey: 'fabric_navy',
    width: 0.76,
    depth: 0.82,
    height: 0.66,
    hidden: { x: 1.54, z: 1.98, rotY: -0.72 },
    gaming: { x: 1.64, z: 2.34, rotY: -2.45 },
  },

  corkBoard: {
    id: 'corkBoard',
    label: '软木照片墙',
    // East wall above bed head: z 0.35->1.25, y 1.05->1.75
    wallX: 2.77,
    minZ: 0.35,
    maxZ: 1.25,
    minY: 1.05,
    maxY: 1.75,
    width: 0.90,
    height: 0.70,
    depth: 0.024,
  },

  plants: {
    large: {
      id: 'plant_large',
      label: '绿植',
      colorKey: 'plant_leaf',
      // V3.3: Restored beside the 1.85m desk east edge along south wall (wardrobe lower bay is now zero-swing sliding doors)
      x: 2.01,
      z: 4.04,
      y: 0.0,
      potRadius: 0.125,
      potHeight: 0.25,
      totalHeight: 1.42,
      minX: 1.88,
      maxX: 2.14,
      minZ: 3.91,
      maxZ: 4.17,
    },
    desk: {
      id: 'plant_desk',
      label: '桌面盆栽',
      // Desk is x 0..1.85, z 3.73..4.35, y=0.74; back-west corner clear of book stack
      x: 0.14,
      z: 4.23,
      y: 0.74,
      potRadius: 0.048,
      potHeight: 0.082,
    },
    bayPothos: {
      id: 'plant_pothos',
      label: '飘窗绿萝',
      // Exposed teak sill on west side of bay window, all vines strictly z <= -0.08
      x: 0.81,
      z: -0.39,
      y: 0.50,
      potRadius: 0.066,
      potHeight: 0.105,
    },
  },

  // V2 §3.3-C: East wall wardrobe top zakka stacking (y >= 1.80, x <= 2.70 clear of nageshi)
  wardrobeTop: {
    baseY: 1.80,
    trailingPlant: {
      x: 2.50,
      z: 3.19,
      potRadius: 0.075,
      potHeight: 0.13,
      minLeafY: 1.42, // strictly clear of north fusuma hikite (z=3.13, y=1.10)
    },
    rattanBox: {
      minX: 2.36,
      maxX: 2.66,
      minY: 1.80,
      maxY: 2.00,
      minZ: 3.38,
      maxZ: 3.66,
      rotY: (-3 * Math.PI) / 180,
    },
    kraftBox: {
      minX: 2.40,
      maxX: 2.62,
      minY: 2.00,
      maxY: 2.10,
      minZ: 3.42,
      maxZ: 3.64,
      rotY: (-6 * Math.PI) / 180,
    },
    suitcase: {
      minX: 2.31,
      maxX: 2.69,
      minY: 1.80,
      maxY: 1.98,
      minZ: 3.74,
      maxZ: 4.30,
      rotY: 0,
    },
    teaChest: {
      minX: 2.36,
      maxX: 2.66,
      minY: 1.98,
      maxY: 2.22,
      minZ: 3.86,
      maxZ: 4.24,
      rotY: (4 * Math.PI) / 180,
    },
    furoshiki: {
      minX: 2.44,
      maxX: 2.60,
      minY: 2.22,
      maxY: 2.30,
      minZ: 4.02,
      maxZ: 4.18,
      rotY: (10 * Math.PI) / 180,
    },
  },

  // V3 §3 & §4: West wall softgoods & accents (no vase, no indigo tapestry, no crate cloth)
  westSoft: {
    // V3 §3: vertical Japanese seaside-tram poster at bed foot (west wall, z 0.44..0.99)
    bedFootPoster: {
      wallX: 0.0,
      minZ: 0.44,
      maxZ: 0.99,
      minY: 0.86,
      maxY: 1.68,
      depth: 0.022,
    },
    // V3.3: chest top items (chest top y=0.80, x 0.02..0.36, z 1.62..2.42)
    chestCup: { x: 0.20, y: 0.86, z: 2.24 }, // sits atop 2 flat books (h=0.06 on y=0.80)
    chestFrame: { x: 0.05, y: 0.80, z: 2.34, width: 0.12, height: 0.16 },
    wallArtA: {
      wallX: 0.0,
      depth: 0.022,
      minY: 1.16,
      maxY: 1.56,
      minZ: 2.00,
      maxZ: 2.32,
    },
    wallArtB: {
      wallX: 0.0,
      depth: 0.018,
      minY: 1.44,
      maxY: 1.68,
      minZ: 1.74,
      maxZ: 1.94,
    },
    // V3.3: ladder shelf 4th tier (y=1.24, z 2.50..3.46) trailing pothos
    shelfPothos: {
      x: 0.19,
      y: 1.24,
      z: 2.62,
      potRadius: 0.052,
      potHeight: 0.072,
    },
    // V3.3: ladder shelf 2nd tier (y=0.44, z 2.50..3.46) small succulent
    shelfSucculent: {
      x: 0.18,
      y: 0.44,
      z: 2.54,
      potRadius: 0.042,
      potHeight: 0.056,
    },
  },

  decor: {
    pegRail: {
      // East wall above nightstand, below nageshi rail (y=1.95)
      wallX: 2.77,
      centerZ: 1.68,
      y: 1.56,
      length: 0.36,
    },
    toteBag: {
      wallX: 2.77,
      z: 1.76,
      pegY: 1.56,
    },
    wallClock: {
      // North wall right of bay window (x 2.08..2.77)
      x: 2.43,
      wallZ: 0.0,
      y: 1.66,
      radius: 0.125,
    },
    smallFrame: {
      x: 2.43,
      wallZ: 0.0,
      y: 1.21,
      width: 0.25,
      height: 0.33,
    },
    nightstandMug: {
      x: 2.47,
      z: 1.75,
      y: 0.50,
    },
    // V3 §5: rattan/canvas laundry hamper at north corner beside nightstand, clear of door & cart
    laundryHamper: {
      x: 2.55,
      z: 1.96,
      r: 0.15,
      h: 0.44,
      mat: 'rattan_weave',
    },
  },

  // Convenience list for 2D floorplan SVG rendering
  planItems: [
    {
      id: 'bed',
      label: '床 1.35×2.0',
      minX: 0.72,
      maxX: 2.75,
      minZ: 0.02,
      maxZ: 1.37,
      colorKey: 'fabric_olive',
      cameraId: 'bedTv',
    },
    {
      id: 'rug',
      label: '复古地毯',
      minX: 0.55,
      maxX: 1.95,
      minZ: 1.75,
      maxZ: 3.55,
      colorKey: 'rug_vintage',
      layer: 'floor',
    },
    {
      id: 'bayCushion',
      label: '飘窗垫',
      minX: 0.98,
      maxX: 2.03,
      minZ: -0.58,
      maxZ: -0.07,
      colorKey: 'fabric_linen_oat',
      cameraId: 'bayWindow',
    },
    {
      id: 'plant_large',
      label: '绿植',
      minX: 1.88,
      maxX: 2.14,
      minZ: 3.91,
      maxZ: 4.17,
      shape: 'circle',
      cx: 2.01,
      cz: 4.04,
      r: 0.14,
      colorKey: 'plant_leaf',
      cameraId: 'desk',
    },
    {
      id: 'beanbag',
      label: '懒人沙发',
      minX: 1.16,
      maxX: 1.92,
      minZ: 1.57,
      maxZ: 2.39,
      shape: 'circle',
      cx: 1.54,
      cz: 1.98,
      r: 0.41,
      colorKey: 'fabric_navy',
      cameraId: 'bedTv',
    },
  ],
};

export default SOFT;
