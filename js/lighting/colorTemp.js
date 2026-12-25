// Physically inspired Kelvin-to-RGB color temperature conversion.
// Based on Tanner Helland's Planckian locus fit, returning perceptual sRGB [0..1]
// and applying Three.js SRGBColorSpace so working linear colors remain accurate.

/**
 * Convert correlated color temperature (Kelvin, 1000K..20000K) to sRGB [0..1].
 * @param {number} kelvin
 * @returns {{ r: number, g: number, b: number }}
 */
export function kelvinToRGB(kelvin) {
  const k = Math.max(1000, Math.min(20000, kelvin));
  const temp = k / 100;

  let r, g, b;

  if (temp <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(temp) - 161.1195681661;
    if (temp <= 19) {
      b = 0;
    } else {
      b = 138.5177312231 * Math.log(temp - 10) - 305.0447927307;
    }
  } else {
    r = 329.698727446 * Math.pow(temp - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(temp - 60, -0.0755148492);
    b = 255;
  }

  return {
    r: Math.max(0, Math.min(255, r)) / 255,
    g: Math.max(0, Math.min(255, g)) / 255,
    b: Math.max(0, Math.min(255, b)) / 255,
  };
}

/**
 * Interpolate two color temperatures along reciprocal Kelvin (mireds)
 * so transitions follow the Planckian blackbody curve without muddy midpoints.
 * @param {number} kA
 * @param {number} kB
 * @param {number} t
 * @returns {number}
 */
export function lerpKelvin(kA, kB, t) {
  const mA = 1e6 / Math.max(1000, kA);
  const mB = 1e6 / Math.max(1000, kB);
  const m = mA + (mB - mA) * t;
  return 1e6 / m;
}

/**
 * Populate a THREE.Color from a Kelvin value using sRGB -> linear conversion.
 * @param {typeof import('three')} THREE
 * @param {number} kelvin
 * @param {THREE.Color} [target]
 * @returns {THREE.Color}
 */
export function kelvinToColor(THREE, kelvin, target = new THREE.Color()) {
  const { r, g, b } = kelvinToRGB(kelvin);
  if (THREE.SRGBColorSpace && target.setRGB.length >= 3) {
    target.setRGB(r, g, b, THREE.SRGBColorSpace);
  } else {
    target.setRGB(r, g, b);
    if (typeof target.convertSRGBToLinear === 'function') {
      target.convertSRGBToLinear();
    }
  }
  return target;
}
