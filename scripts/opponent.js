#!/usr/bin/env node
// A scripted opponent for driving LiveGame against a local cchess-be.
// Run with --help (or -h) for usage, options and exit codes.
const { parseArgs } = require('node:util');
const { io } = require('socket.io-client');
const { Chess } = require('chess.js');
const { LEVELS, findBestMove } = require('./opponent-ai');

const HELP = `OPPONENT(1)                    cchess scripts                   OPPONENT(1)

NAME
       opponent - a scripted chess opponent for driving cchess's LiveGame

SYNOPSIS
       npm run opponent -- [--user USERNAME | --guest] [--casual]
                           [--level LEVEL] [--color w|b] [--time M+I]
                           [--games N] [--delay MS] [--chat] [--idle]
       npm run opponent -- --friend USERNAME [--user USERNAME] [--challenge]
                           [--level LEVEL] [--time M+I] [--games N]
       npm run opponent -- -h | --help

DESCRIPTION
       Reaching a real game through matchmaking needs a second player. This
       script is that player: it signs in to a local cchess-be as the
       bot_1 account (or --user, or a fresh guest), seeks a game,
       and plays the move its engine (scripts/opponent-ai.js) picks at
       --level whenever it's its turn. It answers a draw offer after 2
       seconds, accepting half the time, at random (or as --draw says).

       It plays one game and exits, or --games N of them. Between games it
       offers a rematch and accepts one offered to it, so the series score
       shows beside both names; if a rematch is declined, or none starts
       within 15 seconds, it seeks (or challenges) again instead. An
       aborted game doesn't count, and isn't rematched.

       An account seeks a rated game unless --casual is given; a guest
       always seeks a casual one. Seeks only pair when both are rated or
       both casual, so match the choice made on the app's New Game screen.
       Any opponent rating is accepted. The app can't be signed in as the
       bot's account itself - that would put one account on both sides.

       cchess-be's \`npm run seed:run\` creates bot_1 to bot_5 (password
       "password"), for --user - one per bot, to run several at once.

       Requires Node 22 (see .nvmrc).

OPTIONS
       --time M+I
              Seek (or challenge at) M minutes plus I seconds a move; write
              Ns+I for a start of N seconds instead, e.g. 15s+0. It must
              match the app's time control. Default: 5+0.

       --games N
              Play N games, then exit. Default: 1 - except in friend mode
              without --challenge, which plays the friend's challenges until
              stopped unless --games is given.

       --delay MS
              Milliseconds to wait before each move, on top of the time the
              engine takes to choose it. Default: 800.

       --level easy|medium|hard
              How strongly the bot plays: easy looks one move ahead with
              some randomness, medium two, hard three. Hard can think for a
              few seconds in a busy middlegame - mind it in bullet.
              Default: hard.

       --color w|b
              The color the bot asks for when it seeks or challenges, in a
              casual game only (--casual or --guest): a rated game's colors
              are random. The server pairs it only with a seek that wants
              the other color (or doesn't mind), and gives it that color.
              --color w makes the app play black. Rematches swap colors, as usual, and a
              challenge from the app plays the colors the app chose.

       --user USERNAME
              Sign in as USERNAME (password "password") instead of
              bot_1 - one of the seeded bots, say.

       --guest
              Play as a new guest instead of an account (always casual).

       --casual
              Seek a casual game instead of a rated one.

       --chat Say "Good luck!" when the game starts, and answer chat.

       --idle Never move, so the game is aborted for want of a first move.

       --draw accept|decline
              Answer a draw offer this way, instead of at random.

       --offer-draw
              Offer a draw once both sides have moved, after its own move.

       --moves SAN,SAN,...
              Play these moves first, in turn, each while it's legal, then
              the engine's - for a game an e2e flow can count on, e.g.
              --color b --moves d5 answers 1.e4 with 1...d5.

       --friend USERNAME
              Befriend USERNAME instead of seeking: accept its friend request
              (or send one), answer its messages, and accept and play its
              challenges.

       --challenge
              With --friend, also challenge USERNAME at --time, and exit
              once its games are played.

       -h, --help
              Show this help and exit.

EXIT STATUS
       Friend mode without --challenge or --games keeps running until
       stopped. Otherwise:

       0      Its games are over.
       1      A connection, sign-in or matchmaking error, including the
              bot's account not existing on this server.

ENVIRONMENT
       EXPO_PUBLIC_SERVER_URL
              The server to play on, as for the app itself
              (src/network/env.ts). npm run opponent reads it from .env,
              as Expo does for the app, unless it's already set in the
              environment. Default: http://localhost:3000.

       BOT_PASSWORD
              The account's password, instead of "password" - for an
              account on a real server, such as a house bot's.

       NODE_EXTRA_CA_CERTS
              A certificate authority to trust besides the usual ones -
              Node's own variable, for an https server whose certificate
              comes from its own local CA (a test server's Caddy). It
              has to be set when Node starts, so not in .env.

EXAMPLES
       Seek 5+0 and take either color:
              npm run opponent

       Make the app play black:
              npm run opponent -- --casual --color w

       A quick casual 3+2 opponent:
              npm run opponent -- --casual --time 3+2 --delay 300

       An easy opponent, signed in as a seeded bot:
              npm run opponent -- --user bot_2 --level easy

       Play a best-of-three against the app, rematching between games:
              npm run opponent -- --games 3

       Act as glicko_65163's friend, and challenge it:
              npm run opponent -- --friend glicko_65163 --challenge
`;

const SERVER_URL =
  process.env.EXPO_PUBLIC_SERVER_URL ?? 'http://localhost:3000';
const DEFAULT_USER = 'bot_1';
// The seeded bots' password - or BOT_PASSWORD, for accounts on a real
// server (the house bots).
const BOT_PASSWORD = process.env.BOT_PASSWORD || 'password';

const { values: args } = parseArgs({
  options: {
    color: { type: 'string' },
    time: { type: 'string', default: '5+0' },
    delay: { type: 'string', default: '800' },
    guest: { type: 'boolean', default: false },
    casual: { type: 'boolean', default: false },
    chat: { type: 'boolean', default: false },
    idle: { type: 'boolean', default: false },
    level: { type: 'string', default: 'hard' },
    user: { type: 'string' },
    friend: { type: 'string' },
    challenge: { type: 'boolean', default: false },
    games: { type: 'string' },
    moves: { type: 'string' },
    draw: { type: 'string' },
    'offer-draw': { type: 'boolean', default: false },
    help: { type: 'boolean', short: 'h', default: false },
  },
});

if (args.help) {
  console.log(HELP);
  process.exit(0);
}

// "5+3" is 5 minutes plus 3 seconds a move; "15s+0" starts at 15 seconds.
const [base = '', increment = ''] = args.time.split('+');
const initialSeconds = base.endsWith('s')
  ? Number(base.slice(0, -1))
  : Math.round(Number(base) * 60);
const incrementSeconds = Number(increment);
const moveDelayMs = Number(args.delay);
// Friend mode just answering challenges is a long-running helper; anything
// that starts its own games plays one unless told otherwise.
const gamesToPlay =
  args.games !== undefined
    ? Number(args.games)
    : args.friend && !args.challenge
      ? Infinity
      : 1;
if (!(gamesToPlay >= 1) || (args.games && !Number.isInteger(gamesToPlay))) {
  console.error('--games must be a whole number, 1 or more');
  process.exit(1);
}
// How long to wait for a rematch to start before looking for a new game.
const DRAW_REPLY_DELAY_MS = 2000;
const REMATCH_WAIT_MS = 15_000;
if (!Object.hasOwn(LEVELS, args.level)) {
  console.error(`--level must be one of: ${Object.keys(LEVELS).join(', ')}`);
  process.exit(1);
}
const level = LEVELS[args.level];
// --moves: the moves to play first, in turn, while each is legal - so an e2e
// flow knows the game it'll see - then the engine's.
const scriptedMoves = (args.moves ?? '').split(',').filter(Boolean);
function scriptedMove(chess) {
  const san = scriptedMoves[0];
  if (!san) return null;
  try {
    const move = chess.move(san);
    scriptedMoves.shift();
    return move;
  } catch {
    scriptedMoves.length = 0;
    return null;
  }
}
if (args.user && args.guest) {
  console.error('--user and --guest are alternatives - pass one');
  process.exit(1);
}
const username = args.user ?? DEFAULT_USER;
if (args.color && !['w', 'b'].includes(args.color)) {
  console.error('--color must be "w" or "b"');
  process.exit(1);
}
if (args.color && !args.guest && !args.casual) {
  console.error(
    "--color needs --casual or --guest: a rated game's colors are random",
  );
  process.exit(1);
}
if (
  !Number.isInteger(initialSeconds) ||
  initialSeconds < 1 ||
  !Number.isInteger(incrementSeconds)
) {
  console.error('--time must look like "5+0" or "15s+0"');
  process.exit(1);
}

function log(...parts) {
  console.log('[opponent]', ...parts);
}

async function request(method, path, { body, token } = {}) {
  const response = await fetch(`${SERVER_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  if (!response.ok) {
    const error = new Error(`${method} ${path} failed: ${response.status}`);
    error.status = response.status;
    throw error;
  }
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

function postJson(path, body) {
  return request('POST', path, { body });
}

// Friend mode: become friends with args.friend, then answer its messages
// and challenges.
async function befriend(token) {
  const { incoming } = await request('GET', '/friends/requests', { token });
  const theirRequest = incoming.find(
    (pending) => pending.user.username === args.friend,
  );
  if (theirRequest) {
    await request('POST', `/friends/requests/${theirRequest.id}/accept`, {
      token,
    });
    log('accepted the friend request from', args.friend);
    return;
  }
  try {
    await request('POST', '/friends/requests', {
      token,
      body: { username: args.friend },
    });
    log('sent a friend request to', args.friend);
  } catch (error) {
    // 409: already friends, or a request is already waiting.
    if (error.status !== 409) throw error;
    log('already friends (or a request is pending) with', args.friend);
  }
}

async function signInAsBot() {
  try {
    return await postJson('/auth/login', {
      usernameOrEmail: username,
      password: BOT_PASSWORD,
    });
  } catch (error) {
    throw new Error(
      `${error.message} - create the ${username} account on this server ` +
        `(password "${BOT_PASSWORD}"; cchess-be's \`npm run seed:run\` ` +
        'makes bot_1 to bot_5), or pass --guest',
    );
  }
}

async function main() {
  log('[EXPO_PUBLIC_SERVER_URL]: ', SERVER_URL);
  const session = args.guest
    ? await postJson('/auth/guest')
    : await signInAsBot();
  const myUserId = session.user.id;
  log(
    args.guest ? 'guest' : 'signed in as',
    session.user.username,
    `- playing ${args.level}`,
  );

  const socket = io(SERVER_URL, {
    auth: { token: session.accessToken },
    transports: ['websocket'],
  });

  let gameId = null;
  let myColor = null;
  let gamesPlayed = 0;
  // The game just finished, while a rematch of it might still start.
  let finishedGameId = null;
  let rematchTimer = null;
  let exiting = false;

  function exit(code) {
    socket.disconnect();
    process.exit(code);
  }

  function playIfMyTurn(fen, turn) {
    if (!gameId || turn !== myColor || args.idle) return;
    const chess = new Chess(fen);
    // Mated or stalemated: the push of the move that ended it.
    if (chess.isGameOver()) return;
    const move = scriptedMove(chess) ?? findBestMove(chess, level);
    if (!move) return;
    const playingIn = gameId;
    setTimeout(() => {
      // The game may have ended - on time, say - or a rematch begun, while
      // it waited.
      if (gameId !== playingIn) return;
      log('plays', move.san);
      socket.emit('game:move', {
        gameId: playingIn,
        from: move.from,
        to: move.to,
        promotion: move.promotion,
      });
      // --offer-draw: once both sides have moved (a draw can't be offered
      // before), straight after its own move.
      const bothMoved = Number(fen.split(' ')[5]) >= 2 || myColor === 'b';
      if (args['offer-draw'] && bothMoved && drawOfferedIn !== playingIn) {
        drawOfferedIn = playingIn;
        log('offers a draw');
        socket.emit('game:drawOffer', { gameId: playingIn });
      }
    }, moveDelayMs);
  }
  // The game it's offered a draw in, so it offers one once a game.
  let drawOfferedIn = null;

  let token = session.accessToken;
  let refreshToken = session.refreshToken;
  // Access tokens last 15 minutes: a fresh pair every 10, for the REST
  // calls and for the socket, should it have to connect again - a house bot
  // runs for days.
  setInterval(async () => {
    try {
      const fresh = await postJson('/auth/refresh', { refreshToken });
      token = fresh.accessToken;
      refreshToken = fresh.refreshToken;
      socket.auth.token = token;
    } catch (error) {
      log('could not refresh the token:', error.message);
    }
  }, 10 * 60_000).unref();
  const friendMode = Boolean(args.friend);

  // The color --color asks for, as the server names it; random without.
  const wantedColor =
    args.color === 'w' ? 'white' : args.color === 'b' ? 'black' : 'random';

  function seek() {
    const mode = args.guest || args.casual ? 'casual' : 'rated';
    log(`seeking ${args.time} ${mode}, ${wantedColor}`);
    socket.emit('matchmaking:seek', {
      initialSeconds,
      incrementSeconds,
      rated: !args.guest && !args.casual,
      color: wantedColor,
    });
  }

  async function challengeFriend() {
    await request('POST', '/challenges', {
      token,
      body: {
        opponentUsername: args.friend,
        initialSeconds,
        incrementSeconds,
        rated: !args.casual,
        color: wantedColor,
      },
    });
    log(`challenged ${args.friend} to ${args.time}, ${wantedColor}`);
  }

  function fail(error) {
    console.error('[opponent]', error.message);
    exit(1);
  }

  // After a game, when no rematch is coming: start the next game the way
  // the first one started.
  function lookForNextGame() {
    clearTimeout(rematchTimer);
    finishedGameId = null;
    if (!friendMode) {
      seek();
    } else if (args.challenge) {
      challengeFriend().catch((error) => {
        // Refused because a game has started meanwhile - a rematch after
        // all: play that one.
        if (gameId) log('challenge not needed:', error.message);
        else fail(error);
      });
    } else {
      log(`waiting for a challenge from ${args.friend}`);
    }
  }

  socket.on('connect', () => {
    if (friendMode) {
      log(`connected to ${SERVER_URL} as a friend of ${args.friend}`);
      befriend(token)
        .then(() => (args.challenge ? challengeFriend() : undefined))
        .catch(fail);
      return;
    }
    log(`connected to ${SERVER_URL}`);
    seek();
  });

  // The server refusing the socket (connecting again with a stale token)
  // leaves it closed for good, with no connect_error: say so and stop,
  // rather than wait for pushes that never come.
  socket.on('disconnect', (reason) => {
    if (reason !== 'io server disconnect' || exiting) return;
    console.error('[opponent] disconnected by the server');
    exit(1);
  });

  socket.on('connect_error', (error) => {
    console.error('[opponent] connect_error', error.message);
    exit(1);
  });
  socket.on('auth:error', ({ message }) => {
    console.error('[opponent] auth:error', message);
    exit(1);
  });
  socket.on('matchmaking:error', ({ message }) => {
    console.error('[opponent] matchmaking:error', message);
    exit(1);
  });
  socket.on('game:error', (payload) => {
    log('game:error', payload.message);
    // A rematch that can't start (the opponent is in another game, say) -
    // not one both sides offered at once, which has started all the same.
    if (
      finishedGameId &&
      payload.gameId === finishedGameId &&
      !/already started/i.test(payload.message)
    ) {
      lookForNextGame();
    }
  });

  // Stopped mid-game - by the e2e bot server between flows, or Ctrl-C - it
  // leaves the game rather than walking off: aborted while it still can
  // be (before both sides have moved), resigned after. Its player is then
  // free for the next game at once, not held until the server calls the
  // game abandoned.
  let lastFen = null;
  function leave() {
    if (exiting) return;
    exiting = true;
    if (!friendMode) socket.emit('matchmaking:cancel');
    if (gameId && lastFen) {
      const [, turn, , , , fullmove] = lastFen.split(' ');
      const plies = (Number(fullmove) - 1) * 2 + (turn === 'b' ? 1 : 0);
      const how = plies < 2 ? 'game:abort' : 'game:resign';
      log(how === 'game:abort' ? 'stopped: aborting' : 'stopped: resigning');
      socket.emit(how, { gameId });
    }
    setTimeout(() => exit(0), 500);
  }
  process.on('SIGINT', leave);
  process.on('SIGTERM', leave);

  socket.on('game:created', (snapshot) => {
    lastFen = snapshot.fen;
    clearTimeout(rematchTimer);
    finishedGameId = null;
    // A rematch accepted late can start after the bot has gone back to
    // seeking - drop that seek, so it isn't matched into a second game.
    if (!friendMode) socket.emit('matchmaking:cancel');
    gameId = snapshot.id;
    myColor = snapshot.white.id === myUserId ? 'w' : 'b';
    log(
      snapshot.rematchOfId ? 'rematch in game' : 'matched in game',
      gameId,
      'as',
      myColor === 'w' ? 'white' : 'black',
    );

    socket.emit('game:join', { gameId });
    if (args.chat) {
      socket.emit('game:chat', { gameId, text: 'Good luck!' });
    }
    playIfMyTurn(snapshot.fen, snapshot.turn);
  });

  socket.on('game:chat', (message) => {
    if (message.gameId !== gameId || message.userId === myUserId) return;
    // The server's notes of draws offered and answered aren't anything
    // said - nothing to log or answer.
    if (message.kind !== 'message') return;
    log('chat:', message.text);
    if (args.chat) {
      socket.emit('game:chat', { gameId, text: `You said: ${message.text}` });
    }
  });

  socket.on('game:move', (payload) => {
    if (payload.gameId !== gameId) return;
    lastFen = payload.fen;
    log('move', payload.move.san);
    playIfMyTurn(payload.fen, payload.turn);
  });

  socket.on('game:drawOffered', () => {
    // As --draw says, or a coin flip, so both outcomes of a draw offer can
    // be tried - after a moment's thought rather than instantly.
    const accept =
      args.draw === 'accept' ||
      (args.draw !== 'decline' && Math.random() < 0.5);
    const offeredIn = gameId;
    log(`${accept ? 'accepting' : 'declining'} draw offer`);
    setTimeout(() => {
      // The game may have ended, or a rematch begun, while it thought.
      if (gameId !== offeredIn) return;
      socket.emit('game:drawRespond', { gameId: offeredIn, accept });
    }, DRAW_REPLY_DELAY_MS);
  });

  socket.on('game:over', (snapshot) => {
    if (snapshot.id !== gameId) return;
    gameId = null;
    if (snapshot.status === 'aborted') {
      // Not a game played, and not one to rematch.
      log('game aborted');
      if (!exiting) lookForNextGame();
      return;
    }
    gamesPlayed += 1;
    const score = snapshot.series
      ? ` - series ${snapshot.series.white}-${snapshot.series.black} (white-black)`
      : '';
    log('game over:', snapshot.result, snapshot.resultReason + score);
    if (gamesPlayed >= gamesToPlay) {
      log(`played ${gamesPlayed} ${gamesPlayed === 1 ? 'game' : 'games'}`);
      exit(0);
      return;
    }
    finishedGameId = snapshot.id;
    log('offering a rematch');
    socket.emit('game:rematchOffer', { gameId: finishedGameId });
    rematchTimer = setTimeout(lookForNextGame, REMATCH_WAIT_MS);
  });

  function mySide() {
    return myColor === 'w' ? 'white' : 'black';
  }

  socket.on('game:rematchOffered', ({ gameId: offeredFor, by }) => {
    if (offeredFor !== finishedGameId || by === mySide()) return;
    log('accepting the rematch');
    socket.emit('game:rematchOffer', { gameId: finishedGameId });
  });

  socket.on('game:rematchDeclined', ({ gameId: declinedFor, by }) => {
    if (declinedFor !== finishedGameId || by === mySide()) return;
    log('rematch declined');
    lookForNextGame();
  });

  socket.on('friend:requestReceived', (pending) => {
    if (!friendMode || pending.user.username !== args.friend) return;
    request('POST', `/friends/requests/${pending.id}/accept`, { token })
      .then(() => log('accepted the friend request from', args.friend))
      .catch((error) => log('could not accept:', error.message));
  });

  socket.on('challenge:received', (challenge) => {
    if (!friendMode || challenge.challenger.username !== args.friend) return;
    log('accepting the challenge from', args.friend);
    request('POST', `/challenges/${challenge.id}/accept`, { token }).catch(
      (error) => log('could not accept:', error.message),
    );
  });

  socket.on('dm:message', (message) => {
    if (!friendMode || message.senderId === myUserId) return;
    // A game or position shared with no text has nothing to echo.
    if (!message.text) {
      log('message: shared a', message.attachment?.kind ?? 'something');
      return;
    }
    log('message:', message.text);
    request('POST', `/messages/${args.friend}`, {
      token,
      body: { text: `You said: ${message.text}` },
    }).catch((error) => log('could not reply:', error.message));
  });
}

main().catch((error) => {
  console.error('[opponent]', error.message);
  process.exit(1);
});
