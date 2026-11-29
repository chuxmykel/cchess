import { contrast, textOn } from '../contrast';

// cchess-be's avatar colors (users.service.ts).
const AVATAR_COLORS = [
  '#F5A623',
  '#E8601C',
  '#8E6E53',
  '#3A3A3A',
  '#4A90D9',
  '#7B61FF',
  '#2E9E6B',
  '#D64545',
];

describe('textOn', () => {
  it('is white on a dark fill and ink on a light one', () => {
    expect(textOn('#3A3A3A')).toBe('#ffffff');
    expect(textOn('#F5A623')).toBe('#1a1a1a');
  });

  it.each(AVATAR_COLORS)('reads on the avatar color %s', (color) => {
    // Initials are large and bold.
    expect(contrast(textOn(color), color)).toBeGreaterThanOrEqual(3);
  });

  it('is white on a color it can not read', () => {
    expect(textOn('tomato')).toBe('#ffffff');
  });
});
