import { DEFAULT_POSITION } from 'chess.js';

import { parseImport, pgnClock } from '../pgnImport';

describe('parseImport', () => {
  it('takes a FEN as a position with no moves', () => {
    expect(parseImport('  4k3/8/8/8/4P3/8/8/4K3 w - - 0 1\n')).toEqual({
      ok: true,
      startFen: '4k3/8/8/8/4P3/8/8/4K3 w - - 0 1',
      uciMoves: [],
    });
  });

  it("takes a PGN's moves from the usual start", () => {
    const result = parseImport(`[Event "Casual"]
[White "a"]
[Black "b"]

1. e4 e5 2. Nf3 {a comment} Nc6 (2... d6 3. d4) 3. Bb5 a6 1-0`);

    expect(result).toMatchObject({
      ok: true,
      startFen: DEFAULT_POSITION,
      uciMoves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6'],
    });
  });

  it("reads lichess's annotated PGNs, comments one after another and all", () => {
    const pgn = [
      '[Event "rated bullet game"]',
      '[Site "https://lichess.org/game/VDYB8jjr"]',
      '[Result "0-1"]',
      '[Annotator "lichess.org"]',
      '',
      '1. d4 { [%clk 0:02:00] } 1... e5 { [%clk 0:02:00] } 2. dxe5 { [%clk 0:02:00] }',
      '2... Nc6 { [%clk 0:02:00] } 3. Nf3 { [%clk 0:02:00] } 3... Qe7 { [%clk 0:02:01] }',
      '{ A40 Englund Gambit: Main Line } 4. Bf4 { [%clk 0:02:01] } 4... Qb4+ ; a check',
      '5. Bd2 { [%clk 0:00:10] } { Black wins on time. } 0-1',
    ].join('\r\n');

    const result = parseImport(pgn);

    expect(result).toMatchObject({ ok: true });
    expect(result.ok && result.uciMoves).toEqual([
      'd2d4',
      'e7e5',
      'd4e5',
      'b8c6',
      'g1f3',
      'd8e7',
      'c1f4',
      'e7b4',
      'f4d2',
    ]);
  });

  it('starts from the [FEN] tag when there is one', () => {
    const fen = '7k/4P3/8/8/8/8/8/4K3 w - - 0 1';
    const result = parseImport(`[SetUp "1"]
[FEN "${fen}"]

1. e8=Q+ 1-0`);

    expect(result).toMatchObject({
      ok: true,
      startFen: fen,
      uciMoves: ['e7e8q'],
    });
  });

  it("reads the players and the result from a PGN's tags", () => {
    const result = parseImport(`[White "Carlsen, Magnus"]
[Black "Nepomniachtchi, Ian"]
[WhiteElo "2856"]
[BlackElo "2782"]
[Result "1/2-1/2"]

1. e4 e5 1/2-1/2`);

    expect(result.ok && result.game).toEqual({
      white: { name: 'Carlsen, Magnus', rating: 2856 },
      black: { name: 'Nepomniachtchi, Ian', rating: 2782 },
      result: 'draw',
    });
  });

  it("leaves out what a PGN's tags don't say", () => {
    const result = parseImport(`[White "?"]
[WhiteElo "?"]
[BlackElo "-"]

1. e4 e5 *`);

    expect(result.ok && result.game).toEqual({
      white: { name: null, rating: null },
      black: { name: null, rating: null },
      result: null,
    });
  });

  it('takes the result from the end of the moves, with no tag for it', () => {
    expect(parseImport('1. e4 e5 0-1')).toMatchObject({
      game: { result: 'black' },
    });
    expect(parseImport('1. e4 e5 1-0')).toMatchObject({
      game: { result: 'white' },
    });
  });

  it('says nothing of a game for a FEN', () => {
    expect(parseImport('4k3/8/8/8/4P3/8/8/4K3 w - - 0 1')).not.toHaveProperty(
      'game',
    );
  });

  it('explains what it can not read', () => {
    expect(parseImport('')).toMatchObject({ ok: false });
    expect(parseImport('1. e4 e5 2. Qxf9')).toMatchObject({ ok: false });
    expect(parseImport('[Event "Nothing"]')).toEqual({
      ok: false,
      error: 'There are no moves in that PGN.',
    });
  });

  describe("a PGN's annotations", () => {
    it("brings in lichess's marks, comments, clock times and evals", () => {
      const result = parseImport(`[Event "FIDE World Chess Championship Match"]

1. e4 { [%eval 0.18] [%clk 1:59:56] } 1... e5 { [%eval 0.22] [%clk 1:59:54] }
2. Nf3?! { [%eval -0.3] } { Inaccuracy. Nc3 was best. } { [%clk 1:59:49] }
(2. Nc3 Nf6) 2... Nf6 { [%eval #-3] } 1/2-1/2`);

      expect(result.ok && result.moves).toEqual([
        {
          uci: 'e2e4',
          notes: { clockMs: 7_196_000, eval: { kind: 'cp', cp: 18 } },
        },
        {
          uci: 'e7e5',
          notes: { clockMs: 7_194_000, eval: { kind: 'cp', cp: 22 } },
        },
        {
          uci: 'g1f3',
          notes: {
            glyph: '?!',
            comment: 'Inaccuracy. Nc3 was best.',
            clockMs: 7_189_000,
            eval: { kind: 'cp', cp: -30 },
          },
          variations: [[{ uci: 'b1c3' }, { uci: 'g8f6' }]],
        },
        {
          uci: 'g8f6',
          notes: { eval: { kind: 'mate', moves: 3, winner: 'b' } },
        },
      ]);
    });

    it('reads variations within variations, each from the move it replaces', () => {
      const result = parseImport(
        '1. e4 e5 (1... c5 2. Nf3 (2. c3 d5) 2... d6) (1... e6) 2. Nf3 *',
      );

      expect(result.ok && result.uciMoves).toEqual(['e2e4', 'e7e5', 'g1f3']);
      expect(result.ok && result.moves[1].variations).toEqual([
        [
          { uci: 'c7c5' },
          {
            uci: 'g1f3',
            variations: [[{ uci: 'c2c3' }, { uci: 'd7d5' }]],
          },
          { uci: 'd7d6' },
        ],
        [{ uci: 'e7e6' }],
      ]);
    });

    it("reads the PGN standard's numbered marks and comments before a move", () => {
      const result = parseImport(
        '1. e4 $1 e5 $4 ({a better try} 1... c5 $5) *',
      );

      expect(result.ok && result.moves).toEqual([
        { uci: 'e2e4', notes: { glyph: '!' } },
        {
          uci: 'e7e5',
          notes: { glyph: '??' },
          variations: [
            [{ uci: 'c7c5', notes: { glyph: '!?', comment: 'a better try' } }],
          ],
        },
      ]);
    });

    it('cuts a variation short where it goes wrong, and keeps the game', () => {
      const result = parseImport('1. e4 e5 (1... c5 2. Ke3 Nc6) 2. Nf3 *');

      expect(result.ok && result.uciMoves).toEqual(['e2e4', 'e7e5', 'g1f3']);
      expect(result.ok && result.moves[1].variations).toEqual([
        [{ uci: 'c7c5' }],
      ]);
    });

    it('turns down a main line that goes wrong', () => {
      expect(parseImport('1. e4 e5 2. Ke3 Nc6 *')).toMatchObject({ ok: false });
    });
  });

  describe("a PGN's clock", () => {
    const timed = (...ms: number[]) =>
      ms.map((clockMs, i) => ({ uci: `move${i}`, notes: { clockMs } }));

    it('comes from its clock times and its TimeControl tag', () => {
      const result = parseImport(`[TimeControl "300+3"]

1. e4 { [%clk 0:05:00] } 1... e5 { [%clk 0:05:02] } 2. Nf3 { [%clk 0:04:58] } *`);

      expect(result.ok && result.clock).toEqual({
        initialMs: 300_000,
        incrementMs: 3_000,
        afterMs: [300_000, 302_000, 298_000],
      });
    });

    it("takes a TimeControl tag's first period", () => {
      expect(
        pgnClock(timed(7_200_000, 7_190_000), [
          { kind: 'movesInSeconds', moves: 40, seconds: 7200 },
          { kind: 'increment', seconds: 1800, increment: 30 },
        ]),
      ).toEqual({
        initialMs: 7_200_000,
        incrementMs: 0,
        afterMs: [7_200_000, 7_190_000],
      });
      expect(
        pgnClock(timed(600_000), [{ kind: 'suddenDeath', seconds: 600 }]),
      ).toMatchObject({ initialMs: 600_000, incrementMs: 0 });
    });

    it('starts from the first times, with no increment, for a tag it can not read', () => {
      expect(
        pgnClock(timed(7_196_000, 7_194_000, 7_189_000), "120'/40m + 30'/end"),
      ).toEqual({
        initialMs: 7_196_000,
        incrementMs: 0,
        afterMs: [7_196_000, 7_194_000, 7_189_000],
      });
      expect(pgnClock(timed(60_000), undefined)).toMatchObject({
        initialMs: 60_000,
      });
    });

    it('has none without a time for every move, nor for days or an hourglass', () => {
      expect(
        pgnClock([...timed(60_000), { uci: 'e7e5' }], undefined),
      ).toBeNull();
      expect(pgnClock([], undefined)).toBeNull();
      expect(
        pgnClock(timed(60_000), [
          { kind: 'movesInSeconds', moves: 1, seconds: 259200 },
        ]),
      ).toBeNull();
      expect(
        pgnClock(timed(60_000), [{ kind: 'hourglass', seconds: 180 }]),
      ).toBeNull();
    });
  });
});
