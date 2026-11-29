import React from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { useAppSettings } from '../state/AppProvider';
import { useNavigation } from '../navigation/NavigationContext';
import { useAsync } from '../hooks/useAsync';
import { getDashboardStats } from '../db/progressRepo';
import { getPlanWordIds, getRandomWordsWithExamples } from '../db/vocabularyRepo';
import { SCENARIOS } from '../content/scenarios';
import { speakEnglish } from '../services/tts';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { StatTile } from '../components/StatTile';
import { ProgressBar } from '../components/ProgressBar';
import { Badge } from '../components/Badge';
import { SectionHeader } from '../components/SectionHeader';
import { WordCard } from '../components/WordCard';
import { EmptyState } from '../components/EmptyState';
import { HeroBackdrop } from '../components/HeroBackdrop';
import { PodcastPlaylist } from '../components/PodcastPlaylist';
import type { DashboardStats, VocabularyWord } from '../types';

const QUICK_ACTIONS: Array<{
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  tab: 'search' | 'grammar' | 'scenarios' | 'import' | 'speak' | 'practice';
  tone: 'primary' | 'accent' | 'success' | 'warning';
}> = [
  { label: 'Search words', icon: 'search', tab: 'search', tone: 'primary' },
  { label: 'Speak now', icon: 'mic-outline', tab: 'speak', tone: 'accent' },
  { label: 'Grammar', icon: 'school-outline', tab: 'grammar', tone: 'success' },
  { label: 'Scenarios', icon: 'briefcase-outline', tab: 'scenarios', tone: 'warning' },
  { label: 'Practise', icon: 'create-outline', tab: 'practice', tone: 'primary' },
  { label: 'Import list', icon: 'cloud-upload-outline', tab: 'import', tone: 'success' },
];

const LEARNING_PATH: Array<{
  label: string;
  detail: string;
  icon: keyof typeof Ionicons.glyphMap;
  target: 'learn' | 'practice' | 'speak' | 'scenarios';
}> = [
  { label: 'Learn', detail: 'Meet the words', icon: 'book-outline', target: 'learn' },
  { label: 'Practise', detail: 'Use them', icon: 'create-outline', target: 'practice' },
  { label: 'Speak', detail: 'Say them', icon: 'mic-outline', target: 'speak' },
  { label: 'Scenarios', detail: 'Real office talk', icon: 'briefcase-outline', target: 'scenarios' },
];

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function HomeScreen() {
  const theme = useTheme();
  const { settings } = useAppSettings();
  const navigation = useNavigation();
  const statsState = useAsync<DashboardStats>(() => getDashboardStats(settings.dailyTarget), [
    settings.dailyTarget,
  ]);
  const wordState = useAsync<VocabularyWord[]>(() => getRandomWordsWithExamples(1), []);
  const stats = statsState.data;
  const word = wordState.data?.[0] ?? null;
  const [planBusy, setPlanBusy] = React.useState(false);

  const phraseOfDay = React.useMemo(() => {
    const all = SCENARIOS.flatMap((scenario) =>
      scenario.phrases.map((phrase) => ({ ...phrase, scenario })),
    );
    if (all.length === 0) return null;
    const day = Math.floor(Date.now() / 86_400_000);
    return all[day % all.length];
  }, []);

  const startLearning = async () => {
    setPlanBusy(true);
    try {
      const ids = await getPlanWordIds('new', settings.dailyTarget);
      if (ids.length === 0) {
        Alert.alert(
          'No new words right now',
          'You have already started every word in your list. Review due words or import more vocabulary.',
        );
        return;
      }
      navigation.push({
        name: 'learnSession',
        wordIds: ids,
        title: `Learn ${ids.length} new word${ids.length === 1 ? '' : 's'}`,
        mode: 'new',
      });
    } catch (error) {
      Alert.alert('Could not start', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setPlanBusy(false);
    }
  };

  const startReview = () => {
    if (!stats || stats.dueCount === 0) {
      Alert.alert(
        'Nothing is due yet',
        'Words return for revision based on your quiz, revision, and sentence-practice results. You can still study new words or open Practice.',
      );
      return;
    }
    navigation.push({ name: 'revision' });
  };

  const goQuick = (target: (typeof QUICK_ACTIONS)[number]['tab']) => {
    if (target === 'search') navigation.push({ name: 'search' });
    else if (target === 'grammar') navigation.push({ name: 'grammar' });
    else if (target === 'scenarios') navigation.push({ name: 'scenarios' });
    else if (target === 'import') navigation.push({ name: 'import' });
    else navigation.switchTab(target);
  };

  const goPath = (target: (typeof LEARNING_PATH)[number]['target']) => {
    if (target === 'scenarios') navigation.push({ name: 'scenarios' });
    else navigation.switchTab(target);
  };

  const dailyGoal = stats ? Math.min(stats.studiedToday / Math.max(stats.dailyTarget, 1), 1) : 0;
  const maxWeek = Math.max(1, ...(stats?.week.map((day) => day.studied) ?? [1]));

  return (
    <Screen
      title={greeting()}
      subtitle="Let’s build English you can use at work."
      right={
        <View style={[styles.streakPill, { backgroundColor: theme.colors.accentSoft }]}>
          <Ionicons name="flame" size={16} color={theme.colors.accent} />
          <AppText variant="smallStrong" color={theme.colors.accentText}>
            {stats?.streak ?? 0}
          </AppText>
        </View>
      }
    >
      <Card
        style={[
          styles.hero,
          {
            backgroundColor: theme.colors.hero,
            borderColor: theme.colors.hero,
            shadowColor: theme.colors.hero,
            shadowOpacity: theme.dark ? 0.5 : 0.28,
          },
        ]}
      >
        <HeroBackdrop />
        <View style={styles.heroTop}>
          <View style={styles.heroLabelRow}>
            <Ionicons name="sparkles" size={13} color={theme.colors.accent} />
            <AppText variant="tiny" color={theme.colors.heroMuted}>
              TODAY’S GOAL
            </AppText>
          </View>
          <View style={[styles.heroPill, { backgroundColor: 'rgba(255,255,255,0.14)' }]}>
            <Ionicons name="flame" size={13} color={theme.colors.accent} />
            <AppText variant="tiny" color={theme.colors.onHero}>
              {stats?.streak ?? 0} day streak
            </AppText>
          </View>
        </View>
        <AppText variant="title" color={theme.colors.onHero} style={styles.heroTitle}>
          {stats ? `${stats.studiedToday} of ${stats.dailyTarget} words` : 'Loading your plan…'}
        </AppText>
        <AppText variant="small" color={theme.colors.heroMuted} style={styles.heroSub}>
          Small daily practice beats one long study session. Quiz results decide what returns for revision.
        </AppText>
        <View style={styles.heroProgress}>
          <ProgressBar value={dailyGoal} height={7} color={theme.colors.onHero} trackColor="rgba(255,255,255,0.22)" />
        </View>
        <View style={styles.heroActions}>
          <Button
            label="Learn new words"
            onPress={startLearning}
            loading={planBusy}
            icon="book-outline"
            variant="onPrimary"
            style={styles.heroButton}
          />
          <Button
            label={`Review ${stats?.dueCount ?? 0}`}
            onPress={startReview}
            variant="secondary"
            icon="refresh"
            style={styles.heroButton}
          />
        </View>
      </Card>

      <PodcastPlaylist />

      {statsState.error ? (
        <Card style={styles.errorCard}>
          <AppText variant="small" color={theme.colors.danger}>
            {statsState.error}
          </AppText>
          <Button label="Reload" onPress={statsState.reload} variant="ghost" />
        </Card>
      ) : null}

      <View style={styles.statsGrid}>
        <StatTile label="Total words" value={stats?.totalWords ?? '—'} icon="library-outline" />
        <StatTile
          label="Mastered"
          value={stats?.masteredWords ?? '—'}
          icon="ribbon-outline"
          tone="success"
        />
        <StatTile
          label="Due for review"
          value={stats?.dueCount ?? '—'}
          icon="time-outline"
          tone="accent"
        />
        <StatTile
          label="Quiz today"
          value={
            stats && stats.quizTotalToday > 0
              ? `${stats.quizCorrectToday}/${stats.quizTotalToday}`
              : '—'
          }
          icon="checkmark-done-outline"
        />
      </View>

      {phraseOfDay ? (
        <>
          <SectionHeader
            title="Today’s office phrase"
            subtitle="One natural sentence you can use at work today."
            icon="chatbubble-ellipses-outline"
          />
          <Card style={styles.phraseCard}>
            <View style={styles.phraseTop}>
              <Badge label={phraseOfDay.scenario.category} tone="primary" />
              <Pressable
                onPress={() => speakEnglish(phraseOfDay.english, settings.ttsRate)}
                accessibilityRole="button"
                accessibilityLabel="Listen to today's office phrase"
                style={({ pressed }) => [
                  styles.phrasePlay,
                  { backgroundColor: theme.colors.primarySoft, opacity: pressed ? 0.7 : 1 },
                ]}
              >
                <Ionicons name="volume-high" size={19} color={theme.colors.primary} />
              </Pressable>
            </View>
            <AppText variant="heading" style={styles.phraseText}>
              “{phraseOfDay.english}”
            </AppText>
            {settings.showHindi ? (
              <AppText variant="small" color={theme.colors.hindi}>
                {phraseOfDay.hindi}
              </AppText>
            ) : null}
            <AppText variant="small" color={theme.colors.textMuted}>
              {phraseOfDay.note}
            </AppText>
            <View style={styles.phraseActions}>
              <Button
                label="Open scenario"
                variant="secondary"
                icon="briefcase-outline"
                onPress={() =>
                  navigation.push({ name: 'scenario', scenarioId: phraseOfDay.scenario.id })
                }
                style={styles.flex}
              />
              <Button
                label="Speak today"
                icon="mic-outline"
                onPress={() => navigation.switchTab('speak')}
                style={styles.flex}
              />
            </View>
          </Card>
        </>
      ) : null}

      <SectionHeader
        title="Your learning path"
        subtitle="A simple loop: learn, practise, speak, then use it in a real office situation."
        icon="map-outline"
      />
      <View style={styles.pathGrid}>
        {LEARNING_PATH.map((step, stepIndex) => (
          <Pressable
            key={step.label}
            onPress={() => goPath(step.target)}
            accessibilityRole="button"
            accessibilityLabel={`${step.label}: ${step.detail}`}
            style={({ pressed }) => [
              styles.pathStep,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                opacity: pressed ? 0.8 : 1,
                transform: [{ scale: pressed ? 0.985 : 1 }],
              },
            ]}
          >
            <View style={styles.pathTop}>
              <View
                style={[
                  styles.pathIcon,
                  {
                    backgroundColor:
                      stepIndex === 0 ? theme.colors.primarySoft : theme.colors.surfaceAlt,
                  },
                ]}
              >
                <Ionicons
                  name={step.icon}
                  size={18}
                  color={stepIndex === 0 ? theme.colors.primary : theme.colors.textMuted}
                />
              </View>
              <AppText variant="tiny" color={theme.colors.textSoft}>
                {stepIndex + 1}
              </AppText>
            </View>
            <AppText variant="smallStrong">{step.label}</AppText>
            <AppText variant="tiny" color={theme.colors.textSoft}>
              {step.detail}
            </AppText>
          </Pressable>
        ))}
      </View>

      <SectionHeader
        title="This week"
        subtitle="Words studied each day (not just opened)."
        icon="bar-chart-outline"
        actionLabel="Progress"
        onAction={() => navigation.switchTab('progress')}
      />
      <Card>
        <View style={styles.chart}>
          {stats?.week.map((day) => {
            const height = day.studied === 0 ? 4 : Math.max(8, (day.studied / maxWeek) * 52);
            const isToday = day.day === stats.week[stats.week.length - 1]?.day;
            return (
              <View key={day.day} style={styles.chartColumn}>
                <AppText variant="tiny" color={theme.colors.textSoft} style={styles.chartValue}>
                  {day.studied > 0 ? day.studied : ''}
                </AppText>
                <View
                  style={[
                    styles.bar,
                    {
                      height,
                      backgroundColor: isToday ? theme.colors.primary : theme.colors.primarySoft,
                    },
                  ]}
                />
                <AppText
                  variant="tiny"
                  color={isToday ? theme.colors.primary : theme.colors.textSoft}
                >
                  {day.label}
                </AppText>
              </View>
            );
          })}
        </View>
        {stats && stats.week.every((day) => day.studied === 0) ? (
          <AppText variant="small" color={theme.colors.textMuted} style={styles.chartEmpty}>
            No study activity recorded yet. Your first session will appear here.
          </AppText>
        ) : null}
      </Card>

      <SectionHeader
        title="Word to explore"
        icon="sparkles-outline"
        actionLabel="All words"
        onAction={() => navigation.switchTab('learn')}
      />
      {word ? (
        <WordCard word={word} showHindi={settings.showHindi} onPress={() => navigation.push({ name: 'wordDetail', wordId: word.id })} />
      ) : (
        <Card>
          <EmptyState
            icon="library-outline"
            title="Your vocabulary is empty"
            message="Import your word list to start building professional sentences."
            actionLabel="Import vocabulary"
            onAction={() => navigation.push({ name: 'import' })}
          />
        </Card>
      )}

      <SectionHeader title="Quick actions" icon="grid-outline" />
      <View style={styles.quickGrid}>
        {QUICK_ACTIONS.map((action) => {
          const color =
            action.tone === 'accent'
              ? theme.colors.accent
              : action.tone === 'success'
                ? theme.colors.success
                : action.tone === 'warning'
                  ? theme.colors.warning
                  : theme.colors.primary;
          const soft =
            action.tone === 'accent'
              ? theme.colors.accentSoft
              : action.tone === 'success'
                ? theme.colors.successSoft
                : action.tone === 'warning'
                  ? theme.colors.warningSoft
                  : theme.colors.primarySoft;
          return (
            <Pressable
              key={action.label}
              onPress={() => goQuick(action.tab)}
              accessibilityRole="button"
              accessibilityLabel={action.label}
              style={({ pressed }) => [
                styles.quick,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                  shadowColor: theme.colors.shadow,
                  shadowOpacity: theme.dark ? 0.3 : 0.06,
                  opacity: pressed ? 0.75 : 1,
                  transform: [{ scale: pressed ? 0.985 : 1 }],
                },
              ]}
            >
              <View style={[styles.quickIcon, { backgroundColor: soft }]}>
                <Ionicons name={action.icon} size={20} color={color} />
              </View>
              <View style={styles.quickText}>
                <AppText variant="smallStrong">{action.label}</AppText>
                <Ionicons name="arrow-forward" size={14} color={theme.colors.textSoft} />
              </View>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.notice}>
        <Ionicons name="information-circle-outline" size={16} color={theme.colors.textSoft} />
        <AppText variant="small" color={theme.colors.textSoft} style={styles.noticeText}>
          Nothing new is marked “mastered” just because you opened it. Mastery is estimated from quizzes,
          sentence practice, and spaced revision.
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
  },
  hero: {
    backgroundColor: '#4338CA',
    overflow: 'hidden',
    padding: 20,
    gap: 7,
    borderWidth: 1,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 5,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 4,
  },
  heroLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  heroTitle: { fontSize: 26, lineHeight: 32 },
  heroSub: { maxWidth: 330 },
  heroProgress: { marginTop: 9 },
  heroActions: { flexDirection: 'row', gap: 10, marginTop: 12, flexWrap: 'wrap' },
  heroButton: { flexGrow: 1 },
  errorCard: { marginTop: 12, gap: 6 },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 14,
  },
  phraseCard: { gap: 9, borderWidth: 1 },
  phraseTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  phrasePlay: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  phraseText: { fontSize: 20, lineHeight: 27 },
  phraseActions: { flexDirection: 'row', gap: 9, marginTop: 4 },
  pathGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  pathStep: {
    width: '48%',
    flexGrow: 1,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
    gap: 5,
  },
  pathTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pathIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  chart: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingTop: 4,
    gap: 6,
  },
  chartColumn: { flex: 1, alignItems: 'center', gap: 5 },
  chartValue: { height: 14 },
  bar: { width: '62%', minWidth: 12, borderRadius: 5 },
  chartEmpty: { marginTop: 12 },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  quick: {
    width: '48%',
    flexGrow: 1,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 13,
    gap: 10,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 2,
  },
  quickIcon: {
    width: 38,
    height: 38,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickText: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  notice: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 22,
    paddingHorizontal: 4,
  },
  noticeText: { flex: 1 },
});
