export function detectMobile() {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const narrow = window.innerWidth <= 820;
  const ua = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
  return Boolean(coarse || (narrow && ua) || (narrow && 'ontouchstart' in window));
}

export const QUALITY_PRESETS = {
  high: {
    name: 'high',
    shadowMapSize: 4096,
    shadowEnabled: true,
    ao: 'high',
    bloom: true,
    vignette: true,
    envMapSize: 256,
    textureScale: 1,
    maxPixelRatioDesktop: 2,
    maxPixelRatioMobile: 1.5,
  },
  medium: {
    name: 'medium',
    shadowMapSize: 2048,
    shadowEnabled: true,
    ao: 'low',
    bloom: true,
    vignette: false,
    envMapSize: 128,
    textureScale: 0.5,
    maxPixelRatioDesktop: 1.5,
    maxPixelRatioMobile: 1.5,
  },
  low: {
    name: 'low',
    shadowMapSize: 1024,
    shadowEnabled: true,
    ao: 'off',
    bloom: false,
    vignette: false,
    envMapSize: 64,
    textureScale: 0.5,
    maxPixelRatioDesktop: 1.25,
    maxPixelRatioMobile: 1.25,
  },
};

export function getDefaultQuality(isMobile) {
  return isMobile ? 'medium' : 'high';
}

export function getQualityPreset(quality) {
  return QUALITY_PRESETS[quality] || QUALITY_PRESETS.medium;
}

export function getTargetPixelRatio(quality, isMobile) {
  const preset = getQualityPreset(quality);
  const cap = isMobile ? preset.maxPixelRatioMobile : preset.maxPixelRatioDesktop;
  const dpr = typeof window !== 'undefined' ? (window.devicePixelRatio || 1) : 1;
  return Math.min(dpr, cap);
}
