import React from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { useAppSettings } from '../state/AppProvider';
import { useNavigation } from '../navigation/NavigationContext';
import { useAsync } from '../hooks/useAsync';
import { getDashboardStats } from '../db/progressRepo';
import { getPlanWordIds, getRandomWordsWithExamples } from '../db/vocabularyRepo';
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
import type { DashboardStats, VocabularyWord } from '../types';

const QUICK_ACTIONS: Array<{
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  tab: 'search' | 'grammar' | 'scenarios' | 'settings';
}> = [
  { label: 'Search words', icon: 'search', tab: 'search' },
  { label: 'Grammar', icon: 'school-outline', tab: 'grammar' },
  { label: 'Scenarios', icon: 'briefcase-outline', tab: 'scenarios' },
  { label: 'Import list', icon: 'cloud-upload-outline', tab: 'settings' },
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
    else navigation.push({ name: 'import' });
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
          <AppText variant="smallStrong" color={theme.colors.accent}>
            {stats?.streak ?? 0}
          </AppText>
        </View>
      }
    >
      <Card style={[styles.hero, { backgroundColor: theme.colors.primary }]}>
        <View style={styles.heroGlow} />
        <AppText variant="tiny" color="rgba(255,255,255,0.78)">
          TODAY’S GOAL
        </AppText>
        <AppText variant="title" color={theme.colors.onPrimary} style={styles.heroTitle}>
          {stats ? `${stats.studiedToday} of ${stats.dailyTarget} words` : 'Loading your plan…'}
        </AppText>
        <AppText variant="small" color="rgba(255,255,255,0.82)" style={styles.heroSub}>
          Small daily practice beats one long study session. Quiz results decide what returns for revision.
        </AppText>
        <View style={styles.heroProgress}>
          <ProgressBar value={dailyGoal} height={7} color="rgba(255,255,255,0.92)" />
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

      <SectionHeader
        title="This week"
        subtitle="Words studied each day (not just opened)."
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

      <SectionHeader title="Quick actions" />
      <View style={styles.quickGrid}>
        {QUICK_ACTIONS.map((action) => (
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
                opacity: pressed ? 0.75 : 1,
              },
            ]}
          >
            <View style={[styles.quickIcon, { backgroundColor: theme.colors.surfaceAlt }]}>
              <Ionicons name={action.icon} size={20} color={theme.colors.primary} />
            </View>
            <AppText variant="smallStrong">{action.label}</AppText>
          </Pressable>
        ))}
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
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
  },
  hero: {
    backgroundColor: '#0F766E',
    overflow: 'hidden',
    padding: 20,
    gap: 7,
  },
  heroGlow: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(255,255,255,0.08)',
    right: -40,
    top: -60,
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
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 13,
    gap: 9,
  },
  quickIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notice: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 22,
    paddingHorizontal: 4,
  },
  noticeText: { flex: 1 },
});
