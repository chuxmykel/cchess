import { parseGame, type ParseTree } from '@mliebelt/pgn-parser';
import { Chess, DEFAULT_POSITION, validateFen } from 'chess.js';

import { uciOf } from './analysisTree';
import { glyphOf, MoveNotes, parseClock, parseEval } from './moveNotes';

// A side of a game brought in, as its PGN's tags name it - null where they
// don't say.
export type ImportedPlayer = { name: string | null; rating: number | null };

// What a PGN says of the game beyond its moves: who played it, and how it
// ended - null while it hadn't, or it doesn't say.
export type ImportedGame = {
  white: ImportedPlayer;
  black: ImportedPlayer;
  result: 'white' | 'black' | 'draw' | null;
};

// A move a PGN played, with what it says of it, and the lines it gives in
// its place - each from the position before it.
export type ImportedMove = {
  uci: string;
  notes?: MoveNotes;
  variations?: ImportedMove[][];
};

// `moves`: a PGN's moves, its variations and notes too; `uciMoves`, the
// main line alone.
export type ImportResult =
  | {
      ok: true;
      startFen: string;
      uciMoves: string[];
      moves?: ImportedMove[];
      game?: ImportedGame;
    }
  | { ok: false; error: string };

const UNREADABLE = "That isn't a PGN or a FEN this can read.";

// A game or position pasted in to analyse: a FEN, or a PGN - from the usual
// start or from its [FEN] tag, with its variations, marks, comments, clock
// times and evals. A variation that goes wrong is cut short where it does;
// a main line that does can't be read.
export function parseImport(text: string): ImportResult {
  const trimmed = text.trim();
  if (!trimmed) return { ok: false, error: 'Paste a PGN or a FEN.' };

  if (validateFen(trimmed).ok) {
    return { ok: true, startFen: new Chess(trimmed).fen(), uciMoves: [] };
  }

  const parsed = parsePgn(trimmed);
  if (!parsed) return { ok: false, error: UNREADABLE };
  const tags = (parsed.tags ?? {}) as Record<string, unknown>;
  const tagFen = typeof tags.FEN === 'string' ? tags.FEN : null;
  if (parsed.moves.length === 0 && !tagFen) {
    return { ok: false, error: 'There are no moves in that PGN.' };
  }
  let startFen: string;
  try {
    startFen = new Chess(tagFen ?? DEFAULT_POSITION).fen();
  } catch {
    return { ok: false, error: UNREADABLE };
  }
  const moves = lineOf(startFen, parsed.moves);
  if (moves.length < parsed.moves.length) {
    return { ok: false, error: UNREADABLE };
  }
  return {
    ok: true,
    startFen,
    uciMoves: moves.map((move) => move.uci),
    moves,
    game: gameOf(tags),
  };
}

// One game's PGN; null when it isn't one. Tags alone are a game with no
// moves - the parser reads them as no game at all.
function parsePgn(pgn: string): ParseTree | null {
  try {
    return parseGame(pgn);
  } catch {
    try {
      return parseGame(`${pgn} *`);
    } catch {
      return null;
    }
  }
}

type ParsedMove = ParseTree['moves'][number];

// A line's moves from a position, as far as they're legal.
function lineOf(fen: string, parsed: ParsedMove[]): ImportedMove[] {
  const chess = new Chess(fen);
  const line: ImportedMove[] = [];
  for (const move of parsed) {
    const before = chess.fen();
    let played;
    try {
      played = chess.move(move.notation.notation);
    } catch {
      break;
    }
    const variations = (move.variations ?? [])
      .map((variation) => lineOf(before, variation))
      .filter((variation) => variation.length > 0);
    const notes = notesOf(move);
    line.push({
      uci: uciOf(played),
      ...(notes && { notes }),
      ...(variations.length > 0 && { variations }),
    });
  }
  return line;
}

// What a PGN says of a move: none when it says nothing. A comment before
// the move and one after are both about it.
function notesOf(move: ParsedMove): MoveNotes | null {
  const diag = move.commentDiag;
  const comment = [move.commentMove, diag?.comment]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(' ');
  const clockMs = diag?.clk ? parseClock(diag.clk) : null;
  const score = diag?.eval !== undefined ? parseEval(diag.eval) : null;
  const glyph = glyphOf(move.nag);
  const notes: MoveNotes = {
    ...(glyph && { glyph }),
    ...(comment && { comment }),
    ...(clockMs !== null && { clockMs }),
    ...(score && { eval: score }),
  };
  return Object.keys(notes).length > 0 ? notes : null;
}

const RESULTS: Record<string, ImportedGame['result']> = {
  '1-0': 'white',
  '0-1': 'black',
  '1/2-1/2': 'draw',
};

// The players and result from a PGN's tags - the result taken from the
// moves' end when there's no tag for it.
function gameOf(tags: Record<string, unknown>): ImportedGame {
  // The parser gives some tags as numbers - a rating, say.
  const text = (name: string) => {
    const value = tags[name];
    return typeof value === 'string' || typeof value === 'number'
      ? String(value)
      : undefined;
  };
  return {
    white: playerOf(text('White'), text('WhiteElo')),
    black: playerOf(text('Black'), text('BlackElo')),
    result: RESULTS[text('Result')?.trim() ?? ''] ?? null,
  };
}

function playerOf(
  name: string | undefined,
  elo: string | undefined,
): ImportedPlayer {
  const trimmed = name?.trim();
  const rating = elo?.trim();
  return {
    name: trimmed && trimmed !== '?' ? trimmed : null,
    // The parser reads an unknown one, "-", as 0.
    rating: rating && /^[1-9]\d*$/.test(rating) ? Number(rating) : null,
  };
}
