import { useMemo, useState } from 'react';
import { Alert, StyleSheet, useWindowDimensions, View } from 'react-native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { DEFAULT_POSITION } from 'chess.js';

import { NUMBER_OF_ROWS } from '../../constants';
import { findTimeControl } from '../../constants/timeControls';
import ActionSheet, { ActionSheetAction } from '../../components/ActionSheet';
import { BoardArrow, GameBoard } from '../../components/Board';
import BottomBar from '../../components/BottomBar';
import EngineStatusNote from '../../components/EngineStatusNote';
import GameHeader from '../../components/GameHeader';
import GameOverCard from '../../components/GameOverCard';
import GameOverOverlay from '../../components/GameOverOverlay';
import GameToolbar from '../../components/GameToolbar';
import MoveList from '../../components/MoveList';
import PlayerBarsFrame, {
  SharedPlayerBarProps,
} from '../../components/PlayerBarsFrame';
import PromotionMenu from '../../components/PromotionMenu';
import { useAuthSession } from '../../context/AuthSessionContext';
import { ChessGameContext } from '../../context/ChessGameContext';
import { EngineLevel, SavedEngineGame } from '../../domain/engineGame';
import { capturedMaterial } from '../../domain/material';
import { defeatedColor } from '../../domain/players';
import { useBoardOrientation } from '../../hooks/useBoardOrientation';
import { useEngineGame } from '../../hooks/useEngineGame';
import { useMoveNavigation } from '../../hooks/useMoveNavigation';
import { useMoveNavigationSounds } from '../../hooks/useGameSounds';
import { GameMoveSummary, GameUserSummary } from '../../network/socketEvents';
import { useTheme } from '../../theme';
import { HomeStackParamList } from '../HomeStack/types';
import { analyseAction, flipBoardAction } from '../gameMenuActions';
import EarlierPositionOverlay from '../LiveGame/EarlierPositionOverlay';

const HINT_WEIGHT = 0.15;

function stockfishPlayer(
  level: EngineLevel,
  avatarColor: string,
): GameUserSummary {
  return {
    id: 'stockfish',
    username: 'stockfish',
    // The header names the level.
    displayName: 'Stockfish',
    avatarColor,
    rating: level.elo,
    // Shown with a question mark: an estimate.
    provisional: true,
    isBot: true,
  };
}

const GUEST_PLAYER: Omit<GameUserSummary, 'avatarColor'> = {
  id: 'you',
  username: 'you',
  displayName: 'You',
  rating: null,
  provisional: false,
};

interface EngineGameContentProps {
  saved: SavedEngineGame;
  navigation: NativeStackNavigationProp<HomeStackParamList, 'EngineGame'>;
  onRematch: () => void;
}

const EngineGameContent: React.FC<EngineGameContentProps> = ({
  saved,
  navigation,
  onRematch,
}) => {
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const authSession = useAuthSession();
  const game = useEngineGame(saved);
  const { board, settings, level, result } = game;
  const playerColor = settings.color;
  const isOver = result !== null;
  const { orientation, flip } = useBoardOrientation(playerColor);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isResultDismissed, setIsResultDismissed] = useState(false);

  const moves = useMemo<GameMoveSummary[]>(
    () =>
      board.history.map((move, index) => ({
        ...move,
        ply: index + 1,
        clockAfterMs: 0,
      })),
    [board.history],
  );
  const moveNavigation = useMoveNavigation(moves);
  useMoveNavigationSounds(moves, moveNavigation.currentPly, false);

  const me: GameUserSummary = authSession.isReady
    ? { ...authSession.user, rating: null, provisional: false }
    : { ...GUEST_PLAYER, avatarColor: colors.accent };
  const stockfish = stockfishPlayer(level, colors.textMuted);
  const players = {
    white: playerColor === 'w' ? me : stockfish,
    black: playerColor === 'w' ? stockfish : me,
  };
  const outcome = !result
    ? null
    : result.winner === null
      ? ('draw' as const)
      : result.winner === 'w'
        ? ('white' as const)
        : ('black' as const);

  const showsResult = isOver && moveNavigation.isLive && !isResultDismissed;
  const playerBarProps: SharedPlayerBarProps = {
    ...players,
    clock: game.clock ?? undefined,
    turn: board.turn,
    isGameOver: isOver,
    faded: showsResult,
  };
  const material = capturedMaterial(
    moveNavigation.viewedFen ?? board.fen,
    moves.slice(0, moveNavigation.currentPly),
  );
  const arrows = useMemo<BoardArrow[]>(
    () =>
      game.hint
        ? [{ ...game.hint, color: colors.board.arrows[0], weight: HINT_WEIGHT }]
        : [],
    [game.hint, colors],
  );

  function analyse() {
    navigation.navigate('AnalysisBoard', {
      source: {
        kind: 'import',
        startFen: DEFAULT_POSITION,
        uciMoves: board.uciMoves,
        ply: moveNavigation.currentPly,
      },
    });
  }

  function confirmResign() {
    Alert.alert('Resign?', 'You will lose this game.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Resign', style: 'destructive', onPress: game.resign },
    ]);
  }

  const menuActions: ActionSheetAction[] = [
    flipBoardAction(flip),
    ...(isOver
      ? [analyseAction(analyse)]
      : [
          {
            label: 'Resign',
            onPress: confirmResign,
            destructive: true,
            testID: 'resign-action',
          },
        ]),
    {
      label: 'New game',
      onPress: () => navigation.goBack(),
      testID: 'new-game-action',
    },
  ];

  return (
    <View style={styles.screen}>
      <GameHeader
        title={`Stockfish · Level ${level.level}`}
        subtitle={
          settings.clock
            ? findTimeControl(
                settings.clock.initialSeconds,
                settings.clock.incrementSeconds,
                'rapid',
              ).label
            : 'Untimed'
        }
        onBack={() => navigation.goBack()}
      />

      <MoveList
        moves={moves}
        currentPly={moveNavigation.currentPly}
        onSelectPly={moveNavigation.goTo}
      />

      <ChessGameContext.Provider value={board}>
        <PlayerBarsFrame
          orientation={orientation}
          material={material}
          playerBarProps={playerBarProps}
          testID="engine-game-board-area"
        >
          <GameBoard
            width={width}
            orientation={orientation}
            lastPlayedMove={moves.at(-1) ?? null}
            defeated={defeatedColor(outcome)}
            arrows={arrows}
          />
          {board.pendingPromotion && moveNavigation.isLive && (
            <PromotionMenu
              promotingColor={board.turn}
              boardWidth={width}
              pieceWidth={width / NUMBER_OF_ROWS}
              handlePromotion={board.promoteTo}
              onCancel={board.cancelPromotion}
            />
          )}
          <EarlierPositionOverlay
            fen={moveNavigation.viewedFen ?? board.fen}
            visible={!moveNavigation.isLive}
            width={width}
            orientation={orientation}
            lastMove={moveNavigation.lastMove}
          />
          {showsResult && (
            <GameOverOverlay onDismiss={() => setIsResultDismissed(true)}>
              <GameOverCard
                result={outcome}
                myColor={playerColor}
                resultReason={result.reason}
                myRating={null}
                myRatingDiff={null}
                onNewOpponent={() => navigation.goBack()}
                newGameLabel="New game"
                rematch={{
                  status: 'none',
                  onOffer: onRematch,
                  onDecline: () => {},
                }}
                onDismiss={() => setIsResultDismissed(true)}
                onAnalyse={analyse}
              />
            </GameOverOverlay>
          )}
        </PlayerBarsFrame>
      </ChessGameContext.Provider>

      <EngineStatusNote
        status={game.engineStatus}
        isThinking={game.isThinking}
        onRetry={game.retryEngine}
      />

      <BottomBar>
        <GameToolbar
          onOpenMenu={() => setIsMenuOpen(true)}
          onResign={confirmResign}
          canResign={!isOver}
          onTakeBack={settings.takebacks ? game.takeBack : undefined}
          canTakeBack={game.canTakeBack && moveNavigation.isLive}
          onHint={settings.hints ? game.showHint : undefined}
          canHint={game.canHint && moveNavigation.isLive}
          onAnalyse={isOver ? analyse : undefined}
          moveSteps={moveNavigation}
        />
      </BottomBar>

      <ActionSheet
        visible={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        actions={menuActions}
      />
    </View>
  );
};

export default EngineGameContent;

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    width: '100%',
  },
});
