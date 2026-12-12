// Smaller copies of a photo. Business photos are stored at up to 2 MB; the image service of
// Next.js (/_next/image) resizes them, converts them to WebP and caches the result.
// Only these widths exist (the defaults of next.config images.deviceSizes and imageSizes).
const WIDTHS = [128, 256, 384, 640, 828, 1080, 1920];
const OURS = /^\/(api\/public\/media|photos)\//;

const at = (src, width) => `/_next/image?url=${encodeURIComponent(src)}&w=${width}&q=75`;

// One copy at least `width` pixels wide. Other addresses (blob:, data:) come back unchanged.
export function photoUrl(src, width) {
  if (!src || !OURS.test(src)) return src;
  return at(src, WIDTHS.find((w) => w >= width) || WIDTHS.at(-1));
}

// For <img srcSet>: the browser picks the copy that fits its screen.
export const photoSet = (src) => (src && OURS.test(src) ? WIDTHS.slice(1).map((w) => `${at(src, w)} ${w}w`).join(", ") : undefined);