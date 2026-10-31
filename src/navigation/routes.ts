import type { ExampleContext } from '../types';

export type TabKey = 'home' | 'learn' | 'practice' | 'speak' | 'progress' | 'settings';

export type Route =
  | { name: 'wordDetail'; wordId: number }
  | { name: 'import' }
  | { name: 'search'; collectionId?: number; collectionName?: string }
  | { name: 'editWord'; wordId?: number; prefillWord?: string }
  | { name: 'exampleForm'; wordId: number; exampleId?: number; context?: ExampleContext }
  | { name: 'learnSession'; wordIds: number[]; title: string; mode: 'new' | 'custom' }
  | { name: 'quiz'; kind: 'mcq' | 'fill' }
  | { name: 'revision' }
  | { name: 'writeSentence'; wordId?: number }
  | { name: 'translate'; direction: 'hi-en' | 'en-hi'; wordId?: number }
  | { name: 'grammar' }
  | { name: 'grammarLesson'; lessonId: string }
  | { name: 'scenarios' }
  | { name: 'scenario'; scenarioId: string }
  | { name: 'collections'; wordId?: number }
  | { name: 'collectionDetail'; collectionId: number; collectionName: string }
  | { name: 'aiExamples'; wordId: number }
  | { name: 'conversation'; scenarioId?: string; title?: string };

export interface NavigationApi {
  activeTab: TabKey;
  stack: Route[];
  push: (route: Route) => void;
  pop: () => void;
  replace: (route: Route) => void;
  switchTab: (tab: TabKey) => void;
  canGoBack: boolean;
}
