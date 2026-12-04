import React, { useCallback } from 'react';
import { useNavigation } from '@react-navigation/native';
import {
  createNativeStackNavigator,
  NativeStackNavigationProp,
} from '@react-navigation/native-stack';

import { AnalysisSettingsProvider } from '../../context/AnalysisSettingsContext';
import { useAuthSession } from '../../context/AuthSessionContext';
import { EarnedBadgesProvider } from '../../context/EarnedBadgesContext';
import { DailyGameSettingsProvider } from '../../context/DailyGameSettingsContext';
import { DailyGamePositionsProvider } from '../../context/DailyGamePositionsContext';
import { ReviewSettingsProvider } from '../../context/ReviewSettingsContext';
import { ServerMaintenanceProvider } from '../../context/ServerMaintenanceContext';
import { SocialProvider } from '../../context/SocialContext';
import { useResumeActiveGame } from '../../hooks/useResumeActiveGame';
import HomeTabs from '../HomeTabs';
import LiveGame from '../LiveGame';
import EngineGame from '../EngineGame';
import DailyGame from '../DailyGame';
import DailyAnalysis from '../DailyAnalysis';
import GameViewer from '../GameViewer';
import AnalysisBoard from '../AnalysisBoard';
import Puzzle from '../Puzzle';
import Badges from '../Badges';
import Patterns from '../Patterns';
import AnalysisSettings from '../AnalysisSettings';
import DailyGameSettings from '../DailyGameSettings';
import ReviewSettings from '../ReviewSettings';
import GameNotes from '../GameNotes';
import GameReview from '../GameReview';
import ConditionalMoves from '../ConditionalMoves';
import OpeningExplorer from '../OpeningExplorer';
import UserProfile from '../UserProfile';
import Conversation from '../Conversation';
import GamesList from '../GamesList';
import DailyGamesList from '../DailyGamesList';
import UserFriends from '../UserFriends';
import Friends from '../Friends';
import RatingStats from '../RatingStats';
import { GAME_TYPE_LABELS } from '../../constants/timeControls';
import { GameType } from '../../domain/types';
import SignIn from '../SignIn';
import CreateAccount from '../CreateAccount';
import Licenses from '../Licenses';
import Account from '../Account';
import DeleteAccount from '../DeleteAccount';
import BlockedPlayers from '../BlockedPlayers';
import ChangeEmail from '../ChangeEmail';
import ForgotPassword from '../ForgotPassword';
import ResetPassword from '../ResetPassword';
import VerifyEmail from '../VerifyEmail';
import Report from '../Report';
import Settings from '../Settings';
import Appearance from '../Appearance';
import TermsPrompt from '../../components/TermsPrompt';
import { MaintenanceNotice } from '../../components/MaintenanceBanner';
import { plainHeaderOptions } from '../plainHeaderOptions';
import { HomeStackParamList, RootStackParamList } from './types';

const { Navigator, Screen } = createNativeStackNavigator<HomeStackParamList>();

const HomeStack: React.FC = () => {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  // A game that's just started - or a live one still on, after a restart.
  const openGame = useCallback(
    (gameId: string, gameType?: GameType) =>
      navigation.navigate('HomeStack', {
        screen: gameType === 'daily' ? 'DailyGame' : 'LiveGame',
        params: { gameId },
      }),
    [navigation],
  );
  useResumeActiveGame(openGame);
  const session = useAuthSession();
  const me = session.isReady ? session.user : null;
  const seeAllBadges = useCallback(() => {
    if (!me) return;
    navigation.navigate('HomeStack', {
      screen: 'Badges',
      params: { username: me.username, displayName: me.displayName },
    });
  }, [navigation, me]);

  return (
    <ServerMaintenanceProvider>
      <SocialProvider onGameStarted={openGame}>
        <AnalysisSettingsProvider>
          <DailyGameSettingsProvider>
            <DailyGamePositionsProvider>
              <ReviewSettingsProvider>
                <EarnedBadgesProvider onSeeAll={seeAllBadges}>
                  <Navigator
                    id="HomeStack"
                    initialRouteName="HomeTabs"
                    screenOptions={{
                      headerShown: false,
                    }}
                  >
                    <Screen name="HomeTabs" component={HomeTabs} />
                    <Screen
                      name="LiveGame"
                      component={LiveGame}
                      options={{ gestureEnabled: false }}
                    />
                    <Screen name="EngineGame" component={EngineGame} />
                    <Screen name="DailyGame" component={DailyGame} />
                    <Screen
                      name="DailyAnalysis"
                      component={DailyAnalysis}
                      options={({ navigation }) => ({
                        ...plainHeaderOptions(navigation),
                        title: 'Analysis',
                      })}
                    />
                    <Screen name="GameViewer" component={GameViewer} />
                    <Screen
                      name="GameReview"
                      component={GameReview}
                      // Its summary and its moves are a stack of its own, each
                      // with its header.
                      options={{ headerShown: false }}
                    />
                    <Screen
                      name="Patterns"
                      component={Patterns}
                      options={({ navigation }) => ({
                        ...plainHeaderOptions(navigation),
                        title: 'Your patterns',
                      })}
                    />
                    <Screen
                      name="Badges"
                      component={Badges}
                      options={({ navigation, route }) => ({
                        ...plainHeaderOptions(navigation),
                        title: `${route.params.displayName}'s badges`,
                      })}
                    />
                    <Screen
                      name="Puzzle"
                      component={Puzzle}
                      // Over the tabs, like the analysis board: its toolbar
                      // is the only one at the bottom.
                      options={({ navigation }) => ({
                        ...plainHeaderOptions(navigation),
                        title: 'Puzzle',
                      })}
                    />
                    <Screen
                      name="AnalysisBoard"
                      component={AnalysisBoard}
                      // Over the tabs, so its own toolbar is the only one at the bottom,
                      // and Back returns to wherever it was opened from - the Analysis
                      // tab, or a game.
                      options={({ navigation }) => ({
                        ...plainHeaderOptions(navigation),
                        title: 'Analysis',
                      })}
                    />
                    <Screen
                      name="UserProfile"
                      component={UserProfile}
                      // The profile shows the username in its title itself, once the
                      // avatar block scrolls away.
                      options={({ navigation }) => ({
                        ...plainHeaderOptions(navigation),
                        title: '',
                      })}
                    />
                    <Screen
                      name="Conversation"
                      component={Conversation}
                      options={({ navigation }) =>
                        plainHeaderOptions(navigation)
                      }
                    />
                    <Screen
                      name="FindFriends"
                      component={Friends}
                      options={({ navigation }) => ({
                        ...plainHeaderOptions(navigation),
                        title: 'Friends',
                      })}
                    />
                    <Screen
                      name="UserFriends"
                      component={UserFriends}
                      options={({ navigation }) =>
                        plainHeaderOptions(navigation)
                      }
                    />
                    <Screen
                      name="GamesList"
                      component={GamesList}
                      options={({ navigation }) =>
                        plainHeaderOptions(navigation)
                      }
                    />
                    <Screen
                      name="DailyGamesList"
                      component={DailyGamesList}
                      options={({ navigation }) => ({
                        ...plainHeaderOptions(navigation),
                        title: 'Daily games',
                      })}
                    />
                    <Screen
                      name="RatingStats"
                      component={RatingStats}
                      options={({ navigation, route }) => ({
                        ...plainHeaderOptions(navigation),
                        title: `${GAME_TYPE_LABELS[route.params.category]} rating`,
                      })}
                    />
                    <Screen
                      name="SignIn"
                      component={SignIn}
                      options={({ navigation }) => ({
                        ...plainHeaderOptions(navigation),
                        title: 'Sign in',
                      })}
                    />
                    <Screen
                      name="CreateAccount"
                      component={CreateAccount}
                      options={({ navigation }) => ({
                        ...plainHeaderOptions(navigation),
                        title: 'Create account',
                      })}
                    />
                    <Screen
                      name="AnalysisSettings"
                      component={AnalysisSettings}
                      options={({ navigation }) => ({
                        ...plainHeaderOptions(navigation),
                        title: 'Analysis Settings',
                      })}
                    />
                    <Screen
                      name="OpeningExplorer"
                      component={OpeningExplorer}
                      options={({ navigation }) => ({
                        ...plainHeaderOptions(navigation),
                        title: 'Opening explorer',
                      })}
                    />
                    <Screen
                      name="ConditionalMoves"
                      component={ConditionalMoves}
                      options={({ navigation }) => ({
                        ...plainHeaderOptions(navigation),
                        title: 'Conditional moves',
                      })}
                    />
                    <Screen
                      name="GameNotes"
                      component={GameNotes}
                      options={({ navigation }) => ({
                        ...plainHeaderOptions(navigation),
                        title: 'Notes',
                      })}
                    />
                    <Screen
                      name="DailyGameSettings"
                      component={DailyGameSettings}
                      options={({ navigation }) => ({
                        ...plainHeaderOptions(navigation),
                        title: 'Daily Game Settings',
                      })}
                    />
                    <Screen
                      name="ReviewSettings"
                      component={ReviewSettings}
                      options={({ navigation }) => ({
                        ...plainHeaderOptions(navigation),
                        title: 'Review Settings',
                      })}
                    />
                    <Screen
                      name="Settings"
                      component={Settings}
                      options={({ navigation }) => ({
                        ...plainHeaderOptions(navigation),
                        title: 'Settings',
                      })}
                    />
                    <Screen
                      name="Appearance"
                      component={Appearance}
                      options={({ navigation }) => ({
                        ...plainHeaderOptions(navigation),
                        title: 'Appearance',
                      })}
                    />
                    <Screen
                      name="Account"
                      component={Account}
                      options={({ navigation }) => ({
                        ...plainHeaderOptions(navigation),
                        title: 'Account',
                      })}
                    />
                    <Screen
                      name="DeleteAccount"
                      component={DeleteAccount}
                      options={({ navigation }) => ({
                        ...plainHeaderOptions(navigation),
                        title: 'Delete Account',
                      })}
                    />
                    <Screen
                      name="ForgotPassword"
                      component={ForgotPassword}
                      options={({ navigation }) => ({
                        ...plainHeaderOptions(navigation),
                        title: 'Forgot Password',
                      })}
                    />
                    <Screen
                      name="ResetPassword"
                      component={ResetPassword}
                      options={({ navigation }) => ({
                        ...plainHeaderOptions(navigation),
                        title: 'New Password',
                      })}
                    />
                    <Screen
                      name="VerifyEmail"
                      component={VerifyEmail}
                      options={({ navigation }) => ({
                        ...plainHeaderOptions(navigation),
                        title: 'Confirm Email',
                      })}
                    />
                    <Screen
                      name="ChangeEmail"
                      component={ChangeEmail}
                      options={({ navigation }) => ({
                        ...plainHeaderOptions(navigation),
                        title: 'Change Email',
                      })}
                    />
                    <Screen
                      name="BlockedPlayers"
                      component={BlockedPlayers}
                      options={({ navigation }) => ({
                        ...plainHeaderOptions(navigation),
                        title: 'Blocked Players',
                      })}
                    />
                    <Screen
                      name="Report"
                      component={Report}
                      options={({ navigation }) => ({
                        ...plainHeaderOptions(navigation),
                        title: 'Report',
                      })}
                    />
                    <Screen
                      name="Licenses"
                      component={Licenses}
                      options={({ navigation }) => ({
                        ...plainHeaderOptions(navigation),
                        title: 'Licenses',
                      })}
                    />
                  </Navigator>
                </EarnedBadgesProvider>
                <TermsPrompt />
              </ReviewSettingsProvider>
            </DailyGamePositionsProvider>
          </DailyGameSettingsProvider>
        </AnalysisSettingsProvider>
      </SocialProvider>
      <MaintenanceNotice />
    </ServerMaintenanceProvider>
  );
};

export default HomeStack;
