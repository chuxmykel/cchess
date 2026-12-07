import { glyphOf, parseClock, parseEval } from '../moveNotes';

describe('moveNotes', () => {
  it('reads the marks among NAGs, the first one there', () => {
    expect(glyphOf(['$6'])).toBe('?!');
    expect(glyphOf(['$14', '$2'])).toBe('?');
    expect(glyphOf(['$14'])).toBeNull();
    expect(glyphOf(null)).toBeNull();
  });

  it('reads a clock time as hours, minutes and seconds', () => {
    expect(parseClock('1:59:56')).toBe(7_196_000);
    expect(parseClock(' 0:00:09.5 ')).toBe(9_500);
    expect(parseClock('soon')).toBeNull();
  });

  it("reads an eval as white's view, in pawns or a mate", () => {
    expect(parseEval('0.18')).toEqual({ kind: 'cp', cp: 18 });
    expect(parseEval(-1.25)).toEqual({ kind: 'cp', cp: -125 });
    expect(parseEval('-1.25,20')).toEqual({ kind: 'cp', cp: -125 });
    expect(parseEval('#3')).toEqual({ kind: 'mate', moves: 3, winner: 'w' });
    expect(parseEval('#-3')).toEqual({ kind: 'mate', moves: 3, winner: 'b' });
    expect(parseEval('good for white')).toBeNull();
  });
});
