import { Color, PieceSymbol, Square } from 'chess.js';

export type Position = {
  x: number;
  y: number;
};

// The RN-free half of a piece: no animation/view state, just what's on the board.
export type DomainPiece = {
  square: Square;
  type: PieceSymbol;
  color: Color;
};

// The two squares a move joins - all a board needs to mark the last move.
export type MoveSquares = {
  from: Square;
  to: Square;
};

// The basic identity of a move, shared by both a legal move as reported by
// the engine (DomainMove) and one that's actually been applied
// (AppliedMove): which piece, from where, to where, and - if relevant -
// what it promotes to. Not exported - nothing outside this file needs "just
// the core," only one of the two full shapes below.
type MoveCore = {
  from: Square;
  to: Square;
  piece: PieceSymbol;
  color: Color;
  promotionPiece?: PieceSymbol;
};

// A legal move as reported by the engine, before it's been applied.
export type DomainMove = MoveCore & {
  captured?: PieceSymbol;
  san: string;
};

// A move that has actually been applied to the board, with everything the UI
// needs to animate/update without re-deriving it (capture square, castling
// rook squares, etc).
export type AppliedMove = MoveCore & {
  isCapture: boolean;
  capturedSquare?: Square;
  isEnPassant: boolean;
  isKingSideCastle: boolean;
  isQueenSideCastle: boolean;
  rookFrom?: Square;
  rookTo?: Square;
  isPromotion: boolean;
  san: string;
};

// A king a board marks in danger - in check, or its side beaten: where it
// stands, and whether it has fallen (mated, or the game lost another way).
export type KingInDanger = {
  square: Square;
  fallen: boolean;
};

export type MoveResult =
  | { status: 'illegal' }
  | { status: 'needs-promotion-choice'; from: Square; to: Square }
  | { status: 'ok'; move: AppliedMove };

export const PROMOTION_PIECE_TYPES: readonly PieceSymbol[] = [
  'q',
  'r',
  'b',
  'n',
];

export type GameType = 'bullet' | 'blitz' | 'rapid' | 'classical' | 'daily';

export type GameResult = 'win' | 'loss' | 'draw';

// Where each of the side to move's pieces can go, by the square it's on.
export type LegalTargets = Partial<Record<Square, Square[]>>;

// Why a game ended on the board, without anyone resigning or running out of
// time - the same words as the server's reasons.
export type BoardEndReason =
  | 'checkmate'
  | 'stalemate'
  | 'insufficient-material'
  | 'threefold-repetition'
  | 'fifty-move-rule';

// A move a game has played, with the position it left.
export type PlayedMoveRecord = {
  from: Square;
  to: Square;
  piece: PieceSymbol;
  color: Color;
  san: string;
  captured: PieceSymbol | null;
  promotion: PieceSymbol | null;
  fenAfter: string;
};
