import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { Color } from 'chess.js';

import ActionSheet, { ActionSheetAction } from '../../components/ActionSheet';
import AnalysisView from '../../components/AnalysisView';
import EngineLines, {
  DEPTH_HEIGHT,
  LINE_HEIGHT,
} from '../../components/EngineLines';
import EvalBar, { EVAL_BAR_THICKNESS } from '../../components/EvalBar';
import FriendPickerSheet from '../../components/FriendPickerSheet';
import GameToolbar from '../../components/GameToolbar';
import PgnClocks from '../../components/PgnClocks';
import Toast from '../../components/Toast';
import { THREAT_DEPTH } from '../../constants/analysis';
import { useAnalysisSettingsContext } from '../../context/AnalysisSettingsContext';
import { useEngine } from '../../context/EngineContext';
import { clocksAt, uciToMoveSpec } from '../../domain/analysisTree';
import { finalScore } from '../../domain/evalScore';
import { nullMoveFen } from '../../domain/threat';
import { AnalysisStart } from '../../hooks/useAnalysisTree';
import { useAnalysisWorkspace } from '../../hooks/useAnalysisWorkspace';
import { useAnalysisShare } from '../../hooks/useAnalysisShare';
import { useAppIsActive } from '../../hooks/useAppIsActive';
import { useEngineAnalysis } from '../../hooks/useEngineAnalysis';
import { useSendToFriend } from '../../hooks/useSendToFriend';
import { useToast } from '../../hooks/useToast';
import {
  ExplorerLine,
  lineTo,
  useTakeExplorerLine,
} from '../../hooks/useExplorerLine';
import { analysisArrows } from '../../utils/analysisArrows';
import { flipBoardAction } from '../gameMenuActions';
import { makeStyles, useTheme } from '../../theme';

interface AnalysisBoardContentProps {
  start: AnalysisStart;
  initialOrientation: Color;
  width: number;
  onNewAnalysis: () => void;
  // Opens the position editor on the position shown.
  onEditPosition: (fen: string) => void;
  onOpenSettings: () => void;
  /** The opening explorer, on the line to the position shown. */
  onOpenExplorer: (line: ExplorerLine, orientation: Color) => void;
  /** The line the explorer handed back, to go along. */
  explorerLine?: ExplorerLine;
  onExplorerLineTaken: () => void;
  /** The game's review - for a game brought in to review, as a PGN
   * pasted. Its button takes Flip board's place, which goes in the menu. */
  onReview?: () => void;
  /** The players a pasted PGN names, by its clocks - null where it
   * doesn't. */
  playerNames?: Record<Color, string | null>;
}

// An analysis: a board either side can move on, the engine's view of the
// position shown - its eval, best lines and arrows - the opening, and every
// move tried, variations included.
const AnalysisBoardContent: React.FC<AnalysisBoardContentProps> = ({
  start,
  initialOrientation,
  width,
  onNewAnalysis,
  onEditPosition,
  onOpenSettings,
  onOpenExplorer,
  explorerLine,
  onExplorerLineTaken,
  onReview,
  playerNames,
}) => {
  const styles = useStyles();
  const { colors } = useTheme();

  const workspace = useAnalysisWorkspace(start, initialOrientation);
  const { analysis, game, steps, orientation, flip } = workspace;
  const { settings } = useAnalysisSettingsContext();
  useTakeExplorerLine(analysis, explorerLine, onExplorerLineTaken);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  const { fen } = analysis.current;
  const toast = useToast();
  const sendToFriend = useSendToFriend(toast.show);
  const { shareFen, sharePgn } = useAnalysisShare(
    analysis.tree,
    fen,
    toast.show,
  );
  const over = useMemo(() => finalScore(fen), [fen]);
  const { tree, current } = analysis;
  const clocks = useMemo(() => clocksAt(tree, current.id), [tree, current.id]);
  // Searching only while it's seen: not behind another screen, nor with the
  // app in the background.
  const isFocused = useIsFocused();
  const isAppActive = useAppIsActive();
  const engine = useEngine();
  const engines = engine.status.kind === 'ready' ? engine.status.engines : null;
  const searching = isFocused && isAppActive && !over;
  const showsLines = settings.engineLineCount > 0;
  const searchLimit = useMemo(
    () =>
      settings.searchSeconds === null
        ? { infinite: true }
        : { movetimeMs: settings.searchSeconds * 1000 },
    [settings.searchSeconds],
  );
  const best = useEngineAnalysis(engines?.main ?? null, fen, {
    enabled:
      searching && (settings.evalBar || showsLines || settings.bestMoveArrows),
    // The best move's arrow needs a line even with none shown.
    multiPv: Math.max(1, settings.engineLineCount),
    limit: searchLimit,
  });
  const threatFen = useMemo(
    () => (settings.threatArrows ? nullMoveFen(fen) : null),
    [fen, settings.threatArrows],
  );
  const threat = useEngineAnalysis(engines?.threat ?? null, threatFen, {
    enabled: searching && settings.threatArrows,
    multiPv: 1,
    limit: THREAT_LIMIT,
  });

  const arrows = useMemo(
    () =>
      game.pendingPromotion
        ? []
        : analysisArrows(
            settings.bestMoveArrows && !best.stale ? best.lines : [],
            settings.threatArrows && !threat.stale
              ? threat.lines[0]
              : undefined,
            colors.board,
          ),
    [
      best.lines,
      best.stale,
      threat.lines,
      threat.stale,
      settings.bestMoveArrows,
      settings.threatArrows,
      game.pendingPromotion,
      colors.board,
    ],
  );
  const evalBarAt = settings.evalBar ? settings.evalBarPosition : null;
  // Beside the board, the bar takes its width from the board's.
  const isBarBeside = evalBarAt === 'left' || evalBarAt === 'right';
  const boardWidth = isBarBeside ? width - EVAL_BAR_THICKNESS : width;
  const evalBar = (
    <EvalBar
      // A pasted PGN's eval until the engine has its own.
      score={
        over ??
        (best.stale ? null : best.lines[0]?.score) ??
        current.notes?.eval ??
        null
      }
      direction={isBarBeside ? 'vertical' : 'horizontal'}
      orientation={orientation}
    />
  );

  const menuActions: ActionSheetAction[] = [
    {
      label: 'New analysis',
      onPress: onNewAnalysis,
      immediate: true,
      testID: 'new-analysis-action',
    },
    {
      label: 'Edit position',
      onPress: () => onEditPosition(fen),
      testID: 'edit-position-action',
    },
    ...(onReview ? [flipBoardAction(flip)] : []),
    {
      label: 'Share FEN',
      onPress: shareFen,
      testID: 'share-fen-action',
    },
    {
      label: 'Share PGN',
      onPress: sharePgn,
      testID: 'share-pgn-action',
    },
    ...(sendToFriend.isAvailable
      ? [
          {
            label: 'Send position to a friend',
            onPress: () => sendToFriend.open({ kind: 'position', fen }),
            testID: 'send-position-action',
          },
        ]
      : []),
    {
      label: 'Settings',
      onPress: onOpenSettings,
      testID: 'analysis-settings-action',
    },
  ];
  // The lines keep their room once the game's over - empty, so the board
  // doesn't jump.
  const lines = showsLines && (
    <View
      style={[
        styles.lines,
        { height: settings.engineLineCount * LINE_HEIGHT + DEPTH_HEIGHT },
      ]}
      testID="engine-lines-area"
    >
      {!over && (
        <EngineLines
          status={engine.status.kind}
          downloadProgress={
            engine.status.kind === 'downloading' ? engine.status.progress : 0
          }
          analysis={best}
          onRetry={engine.retry}
          onPlayLine={({ pv }) => {
            const { from, to, promotion } = uciToMoveSpec(pv[0]);
            game.attemptMove(from, to, promotion);
          }}
        />
      )}
    </View>
  );

  return (
    <AnalysisView
      workspace={workspace}
      boardWidth={boardWidth}
      arrows={arrows}
      above={
        <>
          {evalBarAt === 'top' && evalBar}
          {lines}
        </>
      }
      left={evalBarAt === 'left' && evalBar}
      right={evalBarAt === 'right' && evalBar}
      below={
        <>
          {evalBarAt === 'bottom' && evalBar}
          {clocks && (
            <PgnClocks
              clocks={clocks}
              names={{
                w: playerNames?.w ?? 'White',
                b: playerNames?.b ?? 'Black',
              }}
            />
          )}
        </>
      }
      toolbar={
        <GameToolbar
          onOpenMenu={() => setIsMenuOpen(true)}
          onOpenExplorer={() =>
            onOpenExplorer(
              lineTo(analysis.tree, analysis.current.id),
              orientation,
            )
          }
          onFlip={onReview ? undefined : flip}
          onReview={onReview}
          moveSteps={steps}
        />
      }
      testID="analysis-board"
    >
      <ActionSheet
        visible={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        actions={menuActions}
      />
      <FriendPickerSheet
        visible={sendToFriend.pending !== null}
        title="Send this position to"
        friends={sendToFriend.friends}
        onPick={sendToFriend.sendTo}
        onClose={sendToFriend.close}
      />
      <Toast toasts={toast.toasts} />
    </AnalysisView>
  );
};

export default AnalysisBoardContent;

const THREAT_LIMIT = { depth: THREAT_DEPTH };

const useStyles = makeStyles((t) => ({
  lines: {
    justifyContent: 'center',
  },
}));
