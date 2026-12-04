import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

import { SavedEngineGame, startingClock } from '../../domain/engineGame';
import { otherColor } from '../../domain/players';
import { HomeStackParamList } from '../HomeStack/types';
import EngineGameContent from './EngineGameContent';

type EngineGameProps = NativeStackScreenProps<HomeStackParamList, 'EngineGame'>;

// The next game with the same settings, the colors swapped.
function rematchOf(game: SavedEngineGame): SavedEngineGame {
  const { settings } = game;
  return {
    settings: { ...settings, color: otherColor(settings.color) },
    moves: [],
    clockMs: settings.clock ? startingClock(settings.clock) : null,
    result: null,
  };
}

// A game against Stockfish on the device. A rematch plays in place, as a
// game of its own.
const EngineGame: React.FC<EngineGameProps> = ({ navigation, route }) => {
  const insets = useSafeAreaInsets();
  const [game, setGame] = useState(route.params.game);
  const [gameNumber, setGameNumber] = useState(0);

  function rematch() {
    setGame(rematchOf(game));
    setGameNumber((number) => number + 1);
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + 12 }]}>
      <EngineGameContent
        key={gameNumber}
        saved={game}
        navigation={navigation}
        onRematch={rematch}
      />
    </View>
  );
};

export default EngineGame;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
  },
});
