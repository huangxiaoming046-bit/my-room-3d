export const ROOM = {
  // Inner room dimensions (meters); origin = NW corner floor; +x East, +z South, +y Up
  width: 2.77,
  depth: 4.35,
  height: 2.75,
  wallThickness: 0.24,

  center: {
    x: 2.77 / 2,
    y: 2.75 / 2,
    z: 4.35 / 2,
  },

  // North wall bay window alcove
  bayWindow: {
    wall: 'north',
    x0: 0.67,
    x1: 2.08,
    width: 1.41,
    z0: 0,
    z1: -0.80,
    depth: 0.80,
    sillY: 0.50,
    sillThickness: 0.04,
    sillOverhang: 0.025,
    topY: 2.35,
    glassZ: -0.78,
    panels: 3,
    frameWidth: 0.042,
    frameDepth: 0.052,
    mullionWidth: 0.032,
  },

  // East wall hinged Japanese wood door
  door: {
    wall: 'east',
    x: 2.77,
    z0: 2.13,
    z1: 2.95,
    width: 0.82,
    height: 2.10,
    hingeX: 2.77,
    hingeZ: 2.95,
    openAngleDeg: 35,
    minOpenAngleDeg: 0,
    maxOpenAngleDeg: 85,
    swing: 'inward',
    leafThickness: 0.04,
    jambThickness: 0.022,
    casingWidth: 0.055,
  },

  // Architectural trim & wall schemes (A / B / C)
  trim: {
    baseboardHeight: 0.08,
    baseboardDepth: 0.014,
    corniceHeight: 0.04,
    corniceDepth: 0.022,
    nageshiY: 1.95,
    nageshiHeight: 0.09,
    nageshiDepth: 0.016,
    wainscotHeight: 0.95,
    wainscotDepth: 0.012,
    wainscotCapHeight: 0.032,
    wainscotCapDepth: 0.024,
  },

  // Living room placeholder outside east door
  livingRoom: {
    x0: 3.01,
    x1: 5.55,
    z0: 0.65,
    z1: 4.55,
  },
};

export default ROOM;
