import { EngineScore } from './evalScore';
import { MoveClass } from './review/types';

// What a PGN says of a move beyond the move itself: its mark, a comment,
// the mover's clock after it, and an engine's score of where it left the
// game - lichess writes the last two as [%clk] and [%eval] in a comment.

export type MoveGlyph = '!' | '?' | '!!' | '??' | '!?' | '?!';

export type MoveNotes = {
  glyph?: MoveGlyph;
  comment?: string;
  clockMs?: number;
  // White's view, as a PGN gives it.
  eval?: EngineScore;
};

// A move a PGN played, in UCI, with what it says of it, and the lines it
// gives in its place - each from the position before it.
export type ImportedMove = {
  uci: string;
  notes?: MoveNotes;
  variations?: ImportedMove[][];
};

// The review's class of move a mark is drawn in the colors of.
export const GLYPH_CLASSES: Record<MoveGlyph, MoveClass> = {
  '!!': 'brilliant',
  '!': 'best',
  '!?': 'great',
  '?!': 'inaccuracy',
  '?': 'mistake',
  '??': 'blunder',
};

// The marks as PGN's numeric annotation glyphs number them.
const NAG_GLYPHS: Record<string, MoveGlyph> = {
  $1: '!',
  $2: '?',
  $3: '!!',
  $4: '??',
  $5: '!?',
  $6: '?!',
};

// The first of a move's NAGs that's a mark; the rest - "white is better",
// "with the idea" - aren't shown.
export function glyphOf(nags: readonly string[] | null): MoveGlyph | null {
  for (const nag of nags ?? []) {
    if (NAG_GLYPHS[nag]) return NAG_GLYPHS[nag];
  }
  return null;
}

// "1:59:56", "0:00:09.5" - hours, minutes, seconds - in ms. Null for
// anything else.
export function parseClock(text: string): number | null {
  const match = /^(\d+):(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/.exec(text.trim());
  if (!match) return null;
  const [, hours, minutes, seconds] = match;
  return Math.round(
    (Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds)) * 1000,
  );
}

// "0.18" or "-1.25,20" (pawns, then the depth) for a score in pawns; "#3"
// or "#-3" for a mate, white's or black's. Null for anything else.
export function parseEval(text: string | number): EngineScore | null {
  const value = String(text).trim().split(',')[0];
  const mate = /^#(-?)(\d+)$/.exec(value);
  if (mate) {
    return {
      kind: 'mate',
      moves: Number(mate[2]),
      winner: mate[1] ? 'b' : 'w',
    };
  }
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(value)) return null;
  return { kind: 'cp', cp: Math.round(Number(value) * 100) };
}

// A clock time as a PGN writes it: "1:59:56", tenths kept when there are
// any.
export function formatClock(ms: number): string {
  const tenths = Math.round(ms / 100);
  const seconds = Math.floor(tenths / 10);
  const hours = Math.floor(seconds / 3600);
  const minutes = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
  const rest = String(seconds % 60).padStart(2, '0');
  const fraction = tenths % 10 ? `.${tenths % 10}` : '';
  return `${hours}:${minutes}:${rest}${fraction}`;
}

// An eval as a PGN writes it: "0.18", "#-3".
export function formatEval(score: EngineScore): string {
  if (score.kind === 'mate') {
    return `#${score.winner === 'w' ? '' : '-'}${score.moves}`;
  }
  return String(score.cp / 100);
}

// What a PGN says of a move, written back as its comment - lichess's
// commands first, then the words. Null when there's nothing to say.
export function notesComment(notes: MoveNotes | undefined): string | null {
  const parts = [
    notes?.eval && `[%eval ${formatEval(notes.eval)}]`,
    notes?.clockMs !== undefined && `[%clk ${formatClock(notes.clockMs)}]`,
    notes?.comment,
  ].filter(Boolean);
  return parts.length > 0 ? `{ ${parts.join(' ')} }` : null;
}
