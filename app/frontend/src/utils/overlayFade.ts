// Shared text overlay for the bottom of a POI image (detail hero, popular
// card). White because those two sit on a white fill: when the image is
// missing, the placeholder is white too, so the block never shows a grey band.
// The remaining difference between the two call sites is only the padding,
// which follows the text height.
export const OVERLAY_FADE =
  'linear-gradient(to top, rgba(255,255,255,0.88) 0%, rgba(255,255,255,0.62) 35%, rgba(255,255,255,0.25) 65%, rgba(255,255,255,0) 100%)'
