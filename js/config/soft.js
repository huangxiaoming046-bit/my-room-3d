/**
 * Softgoods configuration — V2 coordinates strictly follow 设计方案.md & 设计方案-v2.md.
 * Units: meters. Origin = NW corner floor (x: East 0..2.77, z: South 0..4.35, y: Up 0..2.75).
 */
export const SOFT = {
  bed: {
    id: 'bed',
    label: '床 1.5×2.0',
    cameraId: 'bedTv',
    colorKey: 'fabric_olive',
    // Hard constraint: x 0.69->2.75 (2.06m), z 0.02->1.58 (1.56m)
    minX: 0.69,
    maxX: 2.75,
    minZ: 0.02,
    maxZ: 1.58,
    width: 2.06,
    depth: 1.56,
    frameBottomY: 0.20,
    frameTopY: 0.31,
    mattress: {
      minX: 0.72,
      maxX: 2.72,
      minZ: 0.05,
      maxZ: 1.55,
      length: 2.00,
      width: 1.50,
      height: 0.22,
      bottomY: 0.26,
      topY: 0.48,
    },
    duvet: {
      headX: 2.02,
      footX: 0.72,
      northZ: 0.05,
      southZ: 1.55,
      thickness: 0.032,
    },
    pillows: [
      { x: 2.43, z: 0.46, w: 0.42, d: 0.60, h: 0.155, rotY: 0.06, tiltZ: 0.20 },
      { x: 2.42, z: 1.12, w: 0.42, d: 0.60, h: 0.155, rotY: -0.05, tiltZ: 0.18 },
    ],
    // V2 §5.1: north-most point strictly z >= +0.03 so cushions never clip flush blinds at z=-0.0155
    accentPillows: [
      { x: 1.28, z: 0.23, w: 0.43, d: 0.41, h: 0.175, mat: 'fabric_navy', rotY: 0.22, tiltX: -0.42 },
      { x: 1.56, z: 0.36, w: 0.38, d: 0.35, h: 0.160, mat: 'fabric_honey', rotY: -0.34, tiltX: -0.52 },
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
    // Nightstand occupies x 2.33->2.77, z 1.62->2.02, top y=0.50
    x: 2.53,
    z: 1.77,
    baseY: 0.50,
    height: 0.27,
    shadeRadius: 0.108,
    anchorY: 0.66,
  },

  // V2 §6.2: Vintage chest table lamp (brass stem + pleated oatmeal fabric shade)
  chestLamp: {
    id: 'chestLamp',
    label: '斗柜台灯',
    x: 0.20,
    z: 1.66,
    baseY: 0.88,
    totalHeight: 0.42,
    shadeBottomY: 1.06,
    shadeTopY: 1.30,
    shadeBottomRadius: 0.13,
    shadeTopRadius: 0.095,
    anchorY: 1.20,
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
      // Between desk (x 0..1.85) and wardrobe (x 2.17..2.75)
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

  // V2 §3.3-A & §6.2: West wall softgoods & accents
  westSoft: {
    chestCup: { x: 0.22, y: 0.94, z: 1.99 }, // sits atop 2 flat books (h=0.06 on y=0.88)
    chestFrame: { x: 0.045, y: 0.88, z: 2.10, width: 0.12, height: 0.16 },
    wallArtA: {
      wallX: 0.0,
      depth: 0.022,
      minY: 1.18,
      maxY: 1.58,
      minZ: 1.83,
      maxZ: 2.13,
    },
    wallArtB: {
      wallX: 0.0,
      depth: 0.018,
      minY: 1.50,
      maxY: 1.74,
      minZ: 1.61,
      maxZ: 1.79,
    },
    indigoTapestry: {
      wallX: 0.0,
      minY: 1.24,
      maxY: 1.86,
      minZ: 3.19,
      maxZ: 3.53,
      dowelMinZ: 3.16,
      dowelMaxZ: 3.56,
      hookZ: 3.36,
      hookY: 1.95,
    },
    shelfDriedFlowers: {
      x: 0.13,
      y: 1.70,
      z: 2.78,
      bottleHeight: 0.20,
      peakY: 2.08, // sole intentional line-cross above west nageshi
    },
    shelfSucculent: {
      // S2 shelf top y=0.88; tucked cleanly near north-front section clear of camera & acrylic box
      x: 0.19,
      y: 0.88,
      z: 2.34,
      potRadius: 0.042,
      potHeight: 0.056,
    },
    crateCloth: {
      // Inside open side of C1 cedar crate (z 3.06->3.66, y 0->0.30, x 0.02->0.38)
      x: 0.25,
      y: 0.018,
      z: 3.50,
    },
  },

  decor: {
    pegRail: {
      // East wall above nightstand, below nageshi rail (y=1.95)
      wallX: 2.77,
      centerZ: 1.82,
      y: 1.56,
      length: 0.36,
    },
    toteBag: {
      wallX: 2.77,
      z: 1.91,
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
      x: 2.45,
      z: 1.92,
      y: 0.50,
    },
  },

  // Convenience list for 2D floorplan SVG rendering
  planItems: [
    {
      id: 'bed',
      label: '床 1.5×2.0',
      minX: 0.69,
      maxX: 2.75,
      minZ: 0.02,
      maxZ: 1.58,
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
  ],
};

export default SOFT;
