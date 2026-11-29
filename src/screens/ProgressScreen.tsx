import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { useAppSettings } from '../state/AppProvider';
import { useNavigation } from '../navigation/NavigationContext';
import { useAsync } from '../hooks/useAsync';
import { getProgressOverview } from '../db/progressRepo';
import { formatDateTime } from '../lib/dates';
import type { PracticeMode, ProgressOverview } from '../types';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { StatTile } from '../components/StatTile';
import { ProgressBar } from '../components/ProgressBar';
import { SectionHeader } from '../components/SectionHeader';
import { Badge } from '../components/Badge';
import { WordCard } from '../components/WordCard';
import { EmptyState } from '../components/EmptyState';
import { HeroBackdrop } from '../components/HeroBackdrop';

const MODE_LABELS: Record<PracticeMode, string> = {
  learn: 'Learned a word',
  quiz: 'Multiple-choice quiz',
  fill_blank: 'Fill in the blanks',
  write_sentence: 'Wrote a sentence',
  revision: 'Spaced revision',
  speak: 'Speaking practice',
  scenario: 'Office scenario',
  grammar: 'Grammar lesson',
  conversation: 'AI conversation',
};

export function ProgressScreen() {
  const theme = useTheme();
  const { settings } = useAppSettings();
  const navigation = useNavigation();
  const state = useAsync<ProgressOverview>(() => getProgressOverview(), []);
  const data = state.data;

  const accuracy =
    data && data.totalCorrect + data.totalIncorrect > 0
      ? Math.round((data.totalCorrect / (data.totalCorrect + data.totalIncorrect)) * 100)
      : null;
  const maxWeek = Math.max(1, ...(data?.week.map((day) => day.studied) ?? [1]));
  const studiedRatio = data ? Math.min(data.studiedWords / Math.max(data.totalWords, 1), 1) : 0;

  if (state.loading && !data) {
    return (
      <Screen title="Progress" scroll={false}>
        <View style={styles.center}>
          <ActivityIndicator color={theme.colors.primary} />
          <AppText variant="small" color={theme.colors.textMuted}>
            Calculating your progress…
          </AppText>
        </View>
      </Screen>
    );
  }

  if (state.error && !data) {
    return (
      <Screen title="Progress">
        <Card>
          <EmptyState
            icon="alert-circle-outline"
            title="Could not load progress"
            message={state.error}
            actionLabel="Try again"
            onAction={state.reload}
          />
        </Card>
      </Screen>
    );
  }

  if (!data) return null;

  return (
    <Screen title="Progress" subtitle="Your real activity, not a vanity streak.">
      <Card
        style={[
          styles.hero,
          {
            backgroundColor: theme.colors.hero,
            borderColor: theme.colors.hero,
            shadowColor: theme.colors.hero,
            shadowOpacity: theme.dark ? 0.5 : 0.24,
          },
        ]}
      >
        <HeroBackdrop />
        <View style={styles.heroRow}>
          <View
            style={[
              styles.heroIcon,
              { backgroundColor: 'rgba(255,255,255,0.16)' },
            ]}
          >
            <Ionicons name="flame" size={25} color={theme.colors.accent} />
          </View>
          <View style={styles.flex}>
            <AppText variant="title" color={theme.colors.onHero}>
              {data.streak} day{data.streak === 1 ? '' : 's'}
            </AppText>
            <AppText variant="small" color={theme.colors.heroMuted}>
              Current study streak · {data.wordsStudiedToday} word{data.wordsStudiedToday === 1 ? '' : 's'} studied today
            </AppText>
          </View>
        </View>
        <View style={styles.heroProgress}>
          <View style={styles.progressLabel}>
            <AppText variant="tiny" color={theme.colors.heroMuted}>
              Words studied
            </AppText>
            <AppText variant="tiny" color={theme.colors.onHero}>
              {data.studiedWords} of {data.totalWords}
            </AppText>
          </View>
          <ProgressBar value={studiedRatio} height={7} color={theme.colors.onHero} trackColor="rgba(255,255,255,0.22)" />
        </View>
        <AppText variant="tiny" color={theme.colors.heroMuted}>
          A streak counts days with an assessed activity, not just opening the app.
        </AppText>
      </Card>

      <View style={styles.grid}>
        <StatTile label="Studied words" value={data.studiedWords} icon="book-outline" />
        <StatTile label="Mastered" value={data.masteredWords} icon="ribbon-outline" tone="success" />
        <StatTile label="Difficult" value={data.difficultWords} icon="warning-outline" tone="danger" />
        <StatTile label="Due now" value={data.dueCount} icon="time-outline" tone="accent" />
      </View>

      <View style={styles.grid}>
        <StatTile
          label="Answer accuracy"
          value={accuracy === null ? '—' : `${accuracy}%`}
          icon="analytics-outline"
          tone="success"
        />
        <StatTile label="Sentences written" value={data.sentencesWritten} icon="create-outline" />
      </View>

      <SectionHeader title="This week" subtitle="Words studied each day." icon="bar-chart-outline" />
      <Card>
        <View style={styles.chart}>
          {data.week.map((day, index) => {
            const height = day.studied === 0 ? 4 : Math.max(8, (day.studied / maxWeek) * 54);
            const isToday = index === data.week.length - 1;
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
                <AppText variant="tiny" color={isToday ? theme.colors.primary : theme.colors.textSoft}>
                  {day.label}
                </AppText>
              </View>
            );
          })}
        </View>
        {data.week.every((day) => day.studied === 0) ? (
          <AppText variant="small" color={theme.colors.textMuted} style={styles.chartEmpty}>
            No assessed study this week. One short quiz is enough to begin.
          </AppText>
        ) : null}
      </Card>

      <SectionHeader
        title="What to work on"
        icon="construct-outline"
        subtitle={
          data.issueCounts.length > 0
            ? 'Patterns from your saved sentence checks.'
            : 'Write a sentence to see recurring patterns.'
        }
      />
      {data.issueCounts.length > 0 ? (
        data.issueCounts.map((issue) => (
          <Card key={issue.tag} style={styles.issueCard}>
            <View style={styles.issueHeader}>
              <View style={[styles.issueIcon, { backgroundColor: theme.colors.warningSoft }]}>
                <Ionicons name="alert-circle-outline" size={18} color={theme.colors.warning} />
              </View>
              <View style={styles.flex}>
                <AppText variant="smallStrong">{issue.label}</AppText>
                <AppText variant="tiny" color={theme.colors.textSoft}>
                  {issue.count} recent occurrence{issue.count === 1 ? '' : 's'}
                </AppText>
              </View>
            </View>
            {issue.example ? (
              <AppText variant="small" color={theme.colors.textMuted}>
                {issue.example}
              </AppText>
            ) : null}
          </Card>
        ))
      ) : (
        <Card>
          <View style={styles.emptyRow}>
            <Ionicons name="sparkles-outline" size={20} color={theme.colors.primary} />
            <AppText variant="small" color={theme.colors.textMuted} style={styles.flex}>
              No sentence-check patterns yet. Write a few practice sentences and the common issues will appear here.
            </AppText>
          </View>
          <Button
            label="Write a sentence"
            variant="secondary"
            icon="create-outline"
            onPress={() => navigation.push({ name: 'writeSentence' })}
          />
        </Card>
      )}

      {data.difficult.length > 0 ? (
        <>
          <SectionHeader
            title="Words that need attention"
            icon="warning-outline"
            subtitle="Lowest estimated mastery after real practice."
          />
          {data.difficult.map((word) => (
            <WordCard
              key={word.id}
              word={word}
              showHindi={settings.showHindi}
              onPress={() => navigation.push({ name: 'wordDetail', wordId: word.id })}
            />
          ))}
        </>
      ) : null}

      <SectionHeader title="Recent activity" subtitle="The latest assessed actions." icon="pulse-outline" />
      <Card style={styles.activityCard}>
        {data.recentEvents.length === 0 ? (
          <EmptyState
            icon="pulse-outline"
            title="No activity yet"
            message="Study a word, take a quiz, or write a sentence. Only assessed actions appear here."
            actionLabel="Start practising"
            onAction={() => navigation.switchTab('practice')}
          />
        ) : (
          data.recentEvents.map((event, index) => {
            const tone =
              event.outcome === 'correct'
                ? theme.colors.success
                : event.outcome === 'incorrect'
                  ? theme.colors.danger
                  : event.outcome === 'partial'
                    ? theme.colors.warning
                    : theme.colors.primary;
            return (
              <View
                key={event.id}
                style={[
                  styles.eventRow,
                  index < data.recentEvents.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: theme.colors.border },
                ]}
              >
                <View style={[styles.eventDot, { backgroundColor: tone }]} />
                <View style={styles.flex}>
                  <AppText variant="small">
                    {MODE_LABELS[event.mode] ?? event.mode}
                    {event.word ? ` · ${event.word}` : ''}
                  </AppText>
                  <AppText variant="tiny" color={theme.colors.textSoft}>
                    {formatDateTime(event.createdAt)}
                  </AppText>
                </View>
                <Badge
                  label={event.outcome}
                  tone={
                    event.outcome === 'correct'
                      ? 'success'
                      : event.outcome === 'incorrect'
                        ? 'danger'
                        : event.outcome === 'partial'
                          ? 'warning'
                          : 'neutral'
                  }
                />
              </View>
            );
          })
        )}
      </Card>

      <View style={styles.notice}>
        <Ionicons name="information-circle-outline" size={17} color={theme.colors.textSoft} />
        <AppText variant="small" color={theme.colors.textSoft} style={styles.flex}>
          Mastery and accuracy are estimates built from your answers. They are not a certified language level.
          Spaced revision dates are suggestions, not deadlines.
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 30 },
  flex: { flex: 1 },
  hero: {
    gap: 12,
    padding: 18,
    overflow: 'hidden',
    borderWidth: 1,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 9 },
    elevation: 4,
  },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  heroIcon: { width: 50, height: 50, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  heroProgress: { gap: 5 },
  progressLabel: { flexDirection: 'row', justifyContent: 'space-between' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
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
  issueCard: { marginBottom: 8, gap: 7 },
  issueHeader: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  issueIcon: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  emptyRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, marginBottom: 10 },
  activityCard: { gap: 0 },
  eventRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10 },
  eventDot: { width: 7, height: 7, borderRadius: 4 },
  notice: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginTop: 22, paddingHorizontal: 3 },
});
