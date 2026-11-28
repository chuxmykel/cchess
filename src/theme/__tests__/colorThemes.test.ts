import { contrast } from '../contrast';
import { COLOR_THEMES, ColorThemeName, ThemeMode } from '../themes';

// Classic writes white short.
function sixDigit(hex: string): string {
  return hex.length === 4 ? hex.replace(/[^#]/g, '$&$&') : hex;
}

const NEW_THEMES: ColorThemeName[] = ['brass', 'vermilion', 'teal', 'violet'];
const MODES: ThemeMode[] = ['light', 'dark'];

describe.each(NEW_THEMES)('the %s color theme', (name) => {
  it.each(MODES)('is the %s mode it says', (mode) => {
    expect(COLOR_THEMES[name][mode].mode).toBe(mode);
  });

  it.each(MODES)('keeps its text readable in %s mode', (mode) => {
    const { colors } = COLOR_THEMES[name][mode];
    for (const ground of [colors.background, colors.surface]) {
      expect(contrast(colors.text, ground)).toBeGreaterThanOrEqual(7);
      expect(contrast(colors.textMuted, ground)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(colors.accentText, ground)).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(colors.textOnAccent, colors.accent)).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  it("keeps Classic's colors that mean something on the board", () => {
    const theme = COLOR_THEMES[name].light;
    expect(theme.colors.moveClass).toBe(
      COLOR_THEMES.classic.light.colors.moveClass,
    );
    expect(theme.colors.board.check).toBe(
      COLOR_THEMES.classic.light.colors.board.check,
    );
  });
});

// Colors that say how something went, in every theme, Classic's too: read on
// the page and on its cards.
describe.each([...NEW_THEMES, 'classic' as const])(
  "the %s color theme's status colors",
  (name) => {
    it('read on light mode grounds', () => {
      const { colors } = COLOR_THEMES[name].light;
      const statuses = [
        colors.danger,
        colors.success,
        colors.warning,
        colors.link,
        colors.ratingUp,
        colors.ratingDown,
        colors.ratingEven,
        colors.results.win,
        colors.results.draw,
        colors.results.loss,
      ];
      for (const ground of [colors.background, colors.surface]) {
        for (const status of statuses) {
          expect(contrast(status, sixDigit(ground))).toBeGreaterThanOrEqual(
            4.5,
          );
        }
      }
    });

    it.each(MODES)(
      'show a low clock on the running clock in %s mode',
      (mode) => {
        const { colors } = COLOR_THEMES[name][mode];
        expect(
          contrast(colors.danger, colors.accentSoft),
        ).toBeGreaterThanOrEqual(4.5);
      },
    );

    it.each(MODES)('read on a danger fill in %s mode', (mode) => {
      const { colors } = COLOR_THEMES[name][mode];
      for (const fill of [colors.danger, colors.badge]) {
        expect(
          contrast(sixDigit(colors.onDanger), fill),
        ).toBeGreaterThanOrEqual(4.5);
      }
    });
  },
);
