// White and the ink used in its place on a light fill.
const WHITE = '#ffffff';
const INK = '#1a1a1a';

// WCAG's relative luminance of a six-digit hex color.
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// WCAG's contrast between two six-digit hex colors.
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Text and icons on a fill that isn't a theme's own - a player's avatar
// color - in either mode: white or ink, whichever reads better on it.
export function textOn(fill: string): string {
  if (!/^#[0-9a-f]{6}$/i.test(fill)) return WHITE;
  return contrast(WHITE, fill) >= contrast(INK, fill) ? WHITE : INK;
}
