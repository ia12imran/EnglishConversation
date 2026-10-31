import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AppProvider } from './src/state/AppProvider';
import { useTheme } from './src/theme/ThemeProvider';
import { NavigationProvider } from './src/navigation/NavigationContext';
import type { NavigationApi, Route, TabKey } from './src/navigation/routes';
import { BottomNav } from './src/components/BottomNav';
import { HomeScreen } from './src/screens/HomeScreen';
import { LearnScreen } from './src/screens/LearnScreen';
import { PracticeScreen } from './src/screens/PracticeScreen';
import { SpeakScreen } from './src/screens/SpeakScreen';
import { ProgressScreen } from './src/screens/ProgressScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { WordDetailScreen } from './src/screens/WordDetailScreen';
import { LearnSessionScreen } from './src/screens/LearnSessionScreen';
import { QuizScreen } from './src/screens/QuizScreen';
import { RevisionScreen } from './src/screens/RevisionScreen';
import { WriteSentenceScreen } from './src/screens/WriteSentenceScreen';
import { TranslateScreen } from './src/screens/TranslateScreen';
import { ImportScreen } from './src/screens/ImportScreen';
import { SearchScreen } from './src/screens/SearchScreen';
import { EditWordScreen } from './src/screens/EditWordScreen';
import { ExampleFormScreen } from './src/screens/ExampleFormScreen';
import { CollectionsScreen } from './src/screens/CollectionsScreen';
import { CollectionDetailScreen } from './src/screens/CollectionDetailScreen';
import { GrammarScreen } from './src/screens/GrammarScreen';
import { GrammarLessonScreen } from './src/screens/GrammarLessonScreen';
import { ScenariosScreen } from './src/screens/ScenariosScreen';
import { ScenarioScreen } from './src/screens/ScenarioScreen';
import { AiExamplesScreen } from './src/screens/AiExamplesScreen';
import { ConversationScreen } from './src/screens/ConversationScreen';

function TabScreen({ tab }: { tab: TabKey }) {
  switch (tab) {
    case 'learn':
      return <LearnScreen />;
    case 'practice':
      return <PracticeScreen />;
    case 'speak':
      return <SpeakScreen />;
    case 'progress':
      return <ProgressScreen />;
    case 'settings':
      return <SettingsScreen />;
    case 'home':
    default:
      return <HomeScreen />;
  }
}

function RouteScreen({ route }: { route: Route }) {
  switch (route.name) {
    case 'wordDetail':
      return <WordDetailScreen wordId={route.wordId} />;
    case 'learnSession':
      return <LearnSessionScreen wordIds={route.wordIds} title={route.title} mode={route.mode} />;
    case 'quiz':
      return <QuizScreen kind={route.kind} />;
    case 'revision':
      return <RevisionScreen />;
    case 'writeSentence':
      return <WriteSentenceScreen wordId={route.wordId} />;
    case 'translate':
      return <TranslateScreen direction={route.direction} wordId={route.wordId} />;
    case 'import':
      return <ImportScreen />;
    case 'search':
      return <SearchScreen collectionId={route.collectionId} collectionName={route.collectionName} />;
    case 'editWord':
      return <EditWordScreen wordId={route.wordId} prefillWord={route.prefillWord} />;
    case 'exampleForm':
      return (
        <ExampleFormScreen
          wordId={route.wordId}
          exampleId={route.exampleId}
          context={route.context}
        />
      );
    case 'collections':
      return <CollectionsScreen wordId={route.wordId} />;
    case 'collectionDetail':
      return (
        <CollectionDetailScreen
          collectionId={route.collectionId}
          collectionName={route.collectionName}
        />
      );
    case 'grammar':
      return <GrammarScreen />;
    case 'grammarLesson':
      return <GrammarLessonScreen lessonId={route.lessonId} />;
    case 'scenarios':
      return <ScenariosScreen />;
    case 'scenario':
      return <ScenarioScreen scenarioId={route.scenarioId} />;
    case 'aiExamples':
      return <AiExamplesScreen wordId={route.wordId} />;
    case 'conversation':
      return <ConversationScreen scenarioId={route.scenarioId} title={route.title} />;
    default:
      return <HomeScreen />;
  }
}

function AppShell() {
  const theme = useTheme();
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [stack, setStack] = useState<Route[]>([]);

  const push = useCallback((route: Route) => {
    setStack((current) => [...current, route]);
  }, []);
  const pop = useCallback(() => {
    setStack((current) => current.slice(0, -1));
  }, []);
  const replace = useCallback((route: Route) => {
    setStack((current) => (current.length === 0 ? [route] : [...current.slice(0, -1), route]));
  }, []);
  const switchTab = useCallback((tab: TabKey) => {
    setActiveTab(tab);
    setStack([]);
  }, []);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (stack.length > 0) {
        setStack((current) => current.slice(0, -1));
        return true;
      }
      if (activeTab !== 'home') {
        setActiveTab('home');
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [stack.length, activeTab]);

  const navigation = useMemo<NavigationApi>(
    () => ({
      activeTab,
      stack,
      push,
      pop,
      replace,
      switchTab,
      canGoBack: stack.length > 0,
    }),
    [activeTab, stack, push, pop, replace, switchTab],
  );

  const current = stack[stack.length - 1];

  return (
    <NavigationProvider value={navigation}>
      <View
        style={{
          flex: 1,
          backgroundColor: theme.colors.background,
          alignItems: 'center',
        }}
      >
        <View style={{ flex: 1, width: '100%', maxWidth: 760 }}>
          <StatusBar style={theme.dark ? 'light' : 'dark'} />
          {current ? (
            <RouteScreen key={`${current.name}-${JSON.stringify(current)}`} route={current} />
          ) : (
            <TabScreen tab={activeTab} />
          )}
          {stack.length === 0 ? <BottomNav active={activeTab} onChange={switchTab} /> : null}
        </View>
      </View>
    </NavigationProvider>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </SafeAreaProvider>
  );
}
