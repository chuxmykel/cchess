import { Color } from 'chess.js';

import { toWhitePov } from '../domain/evalScore';
import { parseUciLine } from '../domain/uci';
import {
  AnalysisEngine,
  AnalysisRequest,
  EngineLine,
  EngineUpdate,
  SearchLimit,
  UciTransport,
} from './types';

export const FULL_SKILL_LEVEL = 20;

type Search = {
  request: AnalysisRequest;
  onUpdate: (update: EngineUpdate) => void;
  lines: Map<number, EngineLine>;
  depth: number;
};

// Analysis over UCI. One search at a time: a new request stops the one
// running and waits for its `bestmove` - the engine's word that it has
// stopped - before starting, so a line from the old position is never shown
// as the new one's. Requests that come in the meantime replace each other;
// only the latest runs.
export class UciEngine implements AnalysisEngine {
  private ready = false;
  // A search is running in the engine - ours, or one stopped and not yet
  // finished.
  private busy = false;
  private active: Search | null = null;
  private pending: Search | null = null;
  // Stockfish's own until set: a game's weaker level is set back before the
  // next search that leaves it out.
  private skillLevel = FULL_SKILL_LEVEL;

  constructor(
    private readonly transport: UciTransport,
    private readonly hashMb = 16,
  ) {
    transport.onLine((line) => this.handle(line));
    transport.send('uci');
  }

  analyse(
    request: AnalysisRequest,
    onUpdate: (update: EngineUpdate) => void,
  ): () => void {
    const search: Search = { request, onUpdate, lines: new Map(), depth: 0 };
    this.pending = search;
    if (this.busy) this.stopActive();
    else this.startPending();
    return () => {
      if (this.pending === search) this.pending = null;
      if (this.active === search) this.stopActive();
    };
  }

  private stopActive() {
    // Nothing more of it is reported, even before the engine stops.
    this.active = null;
    this.transport.send('stop');
  }

  private startPending() {
    const search = this.pending;
    if (!this.ready || !search) return;
    this.pending = null;
    this.active = search;
    this.busy = true;
    const { fen, multiPv, limit } = search.request;
    const skillLevel = search.request.skillLevel ?? FULL_SKILL_LEVEL;
    if (skillLevel !== this.skillLevel) {
      this.transport.send(`setoption name Skill Level value ${skillLevel}`);
      this.skillLevel = skillLevel;
    }
    this.transport.send(`setoption name MultiPV value ${multiPv}`);
    this.transport.send(`position fen ${fen}`);
    this.transport.send(goCommand(limit));
  }

  private handle(line: string) {
    const message = parseUciLine(line);
    if (!message) return;
    switch (message.type) {
      case 'uciok':
        this.transport.send(`setoption name Hash value ${this.hashMb}`);
        this.transport.send('isready');
        break;
      case 'readyok':
        this.ready = true;
        this.startPending();
        break;
      case 'info': {
        const search = this.active;
        // An unsettled score - only a bound so far - isn't shown.
        if (!search || message.bound) return;
        const turn = search.request.fen.split(' ')[1] as Color;
        search.lines.set(message.multipv, {
          multipv: message.multipv,
          score: toWhitePov(message.score, turn),
          pv: message.pv,
        });
        search.depth = Math.max(search.depth, message.depth);
        this.report(search, false);
        break;
      }
      case 'bestmove': {
        const search = this.active;
        this.busy = false;
        this.active = null;
        if (search) this.report(search, true, message.move);
        this.startPending();
        break;
      }
    }
  }

  private report(search: Search, done: boolean, bestMove?: string | null) {
    search.onUpdate({
      fen: search.request.fen,
      depth: search.depth,
      lines: [...search.lines.values()]
        .filter((line) => line.multipv <= search.request.multiPv)
        .sort((a, b) => a.multipv - b.multipv),
      done,
      ...(done && { bestMove }),
    });
  }
}

// A search's `go`: on until stopped, to a depth, for a time - or to a depth
// but no longer than a time, whichever comes first.
function goCommand(limit: SearchLimit): string {
  if (limit.infinite) return 'go infinite';
  if (limit.depth !== undefined && limit.movetimeMs !== undefined) {
    return `go depth ${limit.depth} movetime ${limit.movetimeMs}`;
  }
  if (limit.movetimeMs !== undefined) return `go movetime ${limit.movetimeMs}`;
  return `go depth ${limit.depth ?? 18}`;
}
