import sharp from 'sharp';

const SIZE = 40;

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function colorDist(a, b) {
  return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
}

/**
 * Convert avatar image into a 40x40 matrix of shade indices [0..6] for light and dark cards.
 * Index 0 is the empty background square; 1..6 step from subtle to vibrant accent.
 */
export async function buildPortraitMatrix(avatarPath) {
  const { data, info } = await sharp(avatarPath)
    .rotate()
    .resize(SIZE, SIZE, {
      fit: 'cover',
      position: sharp.strategy.attention
    })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const pixels = [];
  for (let i = 0; i < info.width * info.height; i += 1) {
    const r = data[i * 3];
    const g = data[i * 3 + 1];
    const b = data[i * 3 + 2];
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    pixels.push({ r, g, b, lum, x: i % SIZE, y: Math.floor(i / SIZE) });
  }

  // Sample outer border pixels to estimate the plain or outer background color
  const borderPixels = pixels.filter(
    (p) => p.x <= 1 || p.x >= SIZE - 2 || p.y <= 1
  );
  const bgRef = {
    r: median(borderPixels.map((p) => p.r)),
    g: median(borderPixels.map((p) => p.g)),
    b: median(borderPixels.map((p) => p.b)),
    lum: median(borderPixels.map((p) => p.lum))
  };

  const centerPixels = pixels.filter(
    (p) => p.x >= 10 && p.x <= 29 && p.y >= 10 && p.y <= 32
  );
  const centerSortedLum = centerPixels.map((p) => p.lum).sort((a, b) => a - b);
  const centerLowLum = centerSortedLum[Math.floor(centerSortedLum.length * 0.2)];

  const isPlainLightBg =
    bgRef.lum >= 200 &&
    median(borderPixels.map((p) => colorDist(p, bgRef))) <= 24;

  // Detect dark-fur / dark-silhouette subject against a noticeably brighter surround
  const isDarkSubjectOnBrightBg = !isPlainLightBg && bgRef.lum > 115 && centerLowLum < bgRef.lum - 65;

  const fgLums = [];
  const isBgMask = pixels.map((p) => {
    const dist = colorDist(p, bgRef);
    const nearEdge = p.x <= 2 || p.x >= SIZE - 3 || p.y <= 2;
    if (isPlainLightBg) {
      return p.lum >= 205 && dist <= 34;
    }
    if (isDarkSubjectOnBrightBg) {
      // Keep central bright features (like eyes) as foreground, push outer meadow/sky to background
      const distFromCenter = Math.hypot(p.x - 19.5, p.y - 20);
      const isMeadowColor = p.g > p.r + 12 && p.lum > 85 && distFromCenter > 10;
      const closeToBorder = dist < 48 && (nearEdge || distFromCenter > 13);
      return isMeadowColor || closeToBorder || (p.lum > bgRef.lum + 15 && distFromCenter > 12);
    }
    return dist < 24 && p.lum > 205;
  });

  for (let i = 0; i < pixels.length; i += 1) {
    if (!isBgMask[i]) {
      fgLums.push(pixels[i].lum);
    }
  }

  fgLums.sort((a, b) => a - b);
  const minL = fgLums.length > 10 ? fgLums[Math.floor(fgLums.length * 0.04)] : 15;
  const maxL = fgLums.length > 10 ? fgLums[Math.floor(fgLums.length * 0.96)] : 225;
  const span = Math.max(25, maxL - minL);

  const lightGrid = [];
  const darkGrid = [];

  for (let i = 0; i < pixels.length; i += 1) {
    if (isBgMask[i]) {
      lightGrid.push(0);
      darkGrid.push(0);
      continue;
    }

    const norm = Math.min(1, Math.max(0, (pixels[i].lum - minL) / span));

    // Light mode: darker pixels map to deeper crimson (6), lighter features stay soft (1..2)
    const lightShade = Math.min(6, Math.max(1, Math.round(1 + (1 - norm) * 5)));
    lightGrid.push(lightShade);

    // Dark mode:
    // - For plain-light portraits: brighter lit features glow coral (6), shadows sit at (1..2)
    // - For dark silhouettes (e.g. black cat avatar): silhouette glows rich crimson (3..4), bright highlights/eyes pop (6)
    let darkShade;
    if (isDarkSubjectOnBrightBg) {
      if (norm > 0.72) {
        darkShade = 6; // bright eye highlights
      } else if (norm < 0.08) {
        darkShade = 2; // darkest pupil / deep shadow
      } else {
        darkShade = Math.min(5, Math.max(3, Math.round(3 + norm * 2)));
      }
    } else {
      darkShade = Math.min(6, Math.max(1, Math.round(1 + norm * 5)));
    }
    darkGrid.push(darkShade);
  }

  return {
    size: SIZE,
    light: lightGrid,
    dark: darkGrid
  };
}
