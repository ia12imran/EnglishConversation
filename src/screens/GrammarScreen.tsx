import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { useNavigation } from '../navigation/NavigationContext';
import { useAsync } from '../hooks/useAsync';
import { getCompletedGrammarLessons } from '../db/contentRepo';
import { GRAMMAR_LESSONS } from '../content/grammar';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { Badge } from '../components/Badge';
import { ProgressBar } from '../components/ProgressBar';
import { SectionHeader } from '../components/SectionHeader';

export function GrammarScreen() {
  const theme = useTheme();
  const navigation = useNavigation();
  const state = useAsync(() => getCompletedGrammarLessons(), []);
  const completed = state.data ?? {};
  const completedCount = Object.keys(completed).length;

  return (
    <Screen title="Grammar" back subtitle="Short lessons for clear, professional English.">
      <Card style={[styles.hero, { backgroundColor: theme.colors.primarySoft, borderColor: theme.colors.primary }]}>
        <View style={styles.heroRow}>
          <View style={styles.flex}>
            <AppText variant="subheading" color={theme.colors.primary}>
              {completedCount} of {GRAMMAR_LESSONS.length} lessons completed
            </AppText>
            <AppText variant="small" color={theme.colors.textMuted}>
              Each lesson has rules, common mistakes, and a short quiz. Completion is based on the quiz.
            </AppText>
          </View>
          <Ionicons name="school" size={29} color={theme.colors.primary} />
        </View>
        <ProgressBar value={completedCount / GRAMMAR_LESSONS.length} height={7} />
      </Card>

      <SectionHeader title="Lessons" subtitle="Open any lesson. Your best quiz score is kept." />
      {GRAMMAR_LESSONS.map((lesson) => {
        const progress = completed[lesson.id];
        return (
          <Card
            key={lesson.id}
            onPress={() => navigation.push({ name: 'grammarLesson', lessonId: lesson.id })}
            style={styles.card}
          >
            <View style={styles.cardHeader}>
              <View style={[styles.icon, { backgroundColor: progress ? theme.colors.successSoft : theme.colors.surfaceAlt }]}>
                <Ionicons
                  name={progress ? 'checkmark-circle' : 'book-outline'}
                  size={20}
                  color={progress ? theme.colors.success : theme.colors.primary}
                />
              </View>
              <View style={styles.flex}>
                <AppText variant="subheading">{lesson.title}</AppText>
                <AppText variant="small" color={theme.colors.textMuted}>
                  {lesson.subtitle}
                </AppText>
              </View>
              <Ionicons name="chevron-forward" size={18} color={theme.colors.textSoft} />
            </View>
            <View style={styles.metaRow}>
              <Badge label={`${lesson.minutes} min`} tone="neutral" icon="time-outline" />
              <Badge label={`${lesson.rules.length} rules`} tone="primary" />
              <Badge label={`${lesson.quiz.length} quiz`} tone="neutral" />
              {progress ? (
                <Badge
                  label={progress.score !== null ? `Best ${progress.score}%` : 'Completed'}
                  tone="success"
                />
              ) : null}
            </View>
          </Card>
        );
      })}

      <AppText variant="tiny" color={theme.colors.textSoft} style={styles.footer}>
        Grammar explanations are practical guidance, not a complete reference. Context and tone still matter.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  hero: { gap: 12, padding: 16 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  card: { marginBottom: 10, gap: 10 },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  icon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  footer: { marginTop: 20, paddingHorizontal: 3 },
});
