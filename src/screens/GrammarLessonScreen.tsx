import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { useAppSettings } from '../state/AppProvider';
import { useNavigation } from '../navigation/NavigationContext';
import { saveGrammarProgress } from '../db/contentRepo';
import { recordContentActivity } from '../db/progressRepo';
import { GRAMMAR_LESSONS } from '../content/grammar';
import { speakEnglish } from '../services/tts';
import type { GrammarLesson } from '../types';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { EmptyState } from '../components/EmptyState';

export function GrammarLessonScreen({ lessonId }: { lessonId: string }) {
  const theme = useTheme();
  const { settings } = useAppSettings();
  const navigation = useNavigation();
  const lesson: GrammarLesson | undefined = GRAMMAR_LESSONS.find((entry) => entry.id === lessonId);
  const [answers, setAnswers] = useState<Array<number | null>>(() =>
    lesson ? lesson.quiz.map(() => null) : [],
  );
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  if (!lesson) {
    return (
      <Screen title="Grammar lesson" back>
        <Card>
          <EmptyState
            icon="school-outline"
            title="Lesson not found"
            message="This lesson may have been renamed in a newer app version."
            actionLabel="Back to lessons"
            onAction={navigation.pop}
          />
        </Card>
      </Screen>
    );
  }

  const answeredCount = answers.filter((answer) => answer !== null).length;
  const correctCount = answers.filter((answer, index) => answer === lesson.quiz[index].correctIndex).length;
  const score = answers.length === 0 ? 0 : Math.round((correctCount / answers.length) * 100);

  const choose = (questionIndex: number, optionIndex: number) => {
    if (submitted) return;
    setAnswers((current) => current.map((value, index) => (index === questionIndex ? optionIndex : value)));
  };

  const submit = async () => {
    if (answeredCount < lesson.quiz.length) {
      Alert.alert('Answer every question', `You have answered ${answeredCount} of ${lesson.quiz.length}.`);
      return;
    }
    setSubmitted(true);
    setSaving(true);
    try {
      const finalScore = Math.round((correctCount / lesson.quiz.length) * 100);
      await saveGrammarProgress(lesson.id, finalScore);
      await recordContentActivity('grammar', 'completed', finalScore, { lessonId: lesson.id });
    } catch {
      // The lesson still shows its result; progress will be saved on the next attempt.
    } finally {
      setSaving(false);
    }
  };

  const retry = () => {
    setAnswers(lesson.quiz.map(() => null));
    setSubmitted(false);
  };

  return (
    <Screen
      title={lesson.title}
      back
      subtitle={`${lesson.level} · ${lesson.minutes} min · ${lesson.rules.length} rules`}
    >
      <Card style={[styles.goal, { backgroundColor: theme.colors.primarySoft }]}>
        <View style={styles.goalRow}>
          <Ionicons name="flag-outline" size={19} color={theme.colors.primary} />
          <AppText variant="small" color={theme.colors.textMuted} style={styles.flex}>
            {lesson.subtitle}
          </AppText>
        </View>
      </Card>

      <Card
        style={[
          styles.easyCard,
          { backgroundColor: theme.colors.successSoft, borderColor: theme.colors.success },
        ]}
      >
        <View style={styles.easyHeader}>
          <Ionicons name="bulb-outline" size={19} color={theme.colors.success} />
          <AppText variant="smallStrong" color={theme.colors.success}>
            In simple words
          </AppText>
        </View>
        <AppText variant="small" color={theme.colors.textMuted}>
          {lesson.easyIntro}
        </AppText>
      </Card>

      {lesson.rules.map((rule, index) => (
        <Card key={rule.heading} style={styles.ruleCard}>
          <View style={styles.ruleHeader}>
            <View style={[styles.number, { backgroundColor: theme.colors.primarySoft }]}>
              <AppText variant="tiny" color={theme.colors.primary}>
                {index + 1}
              </AppText>
            </View>
            <View style={styles.flex}>
              <AppText variant="tiny" color={theme.colors.textSoft}>
                RULE {index + 1} OF {lesson.rules.length}
              </AppText>
              <AppText variant="subheading">{rule.heading}</AppText>
            </View>
          </View>
          <AppText variant="small" color={theme.colors.textMuted}>
            {rule.explanation}
          </AppText>
          <View style={styles.exampleBox}>
            <View style={styles.exampleRow}>
              <AppText variant="smallStrong" style={styles.flex}>
                {rule.example}
              </AppText>
              <Pressable
                onPress={() => speakEnglish(rule.example, Math.max(0.5, settings.ttsRate * 0.8))}
                accessibilityRole="button"
                accessibilityLabel="Listen to this example"
                hitSlop={8}
                style={({ pressed }) => [
                  styles.listenButton,
                  { backgroundColor: theme.colors.surface, opacity: pressed ? 0.65 : 1 },
                ]}
              >
                <Ionicons name="volume-medium-outline" size={17} color={theme.colors.primary} />
              </Pressable>
            </View>
            {settings.showHindi && rule.hindi ? (
              <AppText variant="small" color={theme.colors.hindi}>
                {rule.hindi}
              </AppText>
            ) : null}
          </View>
        </Card>
      ))}

      <Card
        style={[
          styles.rememberCard,
          { backgroundColor: theme.colors.accentSoft, borderColor: theme.colors.accent },
        ]}
      >
        <View style={styles.easyHeader}>
          <Ionicons name="bookmark-outline" size={18} color={theme.colors.accentText} />
          <AppText variant="smallStrong" color={theme.colors.accentText}>
            Remember this
          </AppText>
        </View>
        <AppText variant="smallStrong">{lesson.remember}</AppText>
      </Card>

      <AppText variant="subheading" style={styles.sectionTitle}>
        Common mistakes
      </AppText>
      <Card style={styles.mistakeCard}>
        {lesson.commonMistakes.map((mistake) => (
          <View key={mistake.wrong} style={styles.mistake}>
            <View style={styles.mistakeLine}>
              <Ionicons name="close-circle" size={16} color={theme.colors.danger} />
              <AppText variant="small" color={theme.colors.danger} style={styles.flex}>
                {mistake.wrong}
              </AppText>
            </View>
            <View style={styles.mistakeLine}>
              <Ionicons name="checkmark-circle" size={16} color={theme.colors.success} />
              <AppText variant="small" color={theme.colors.success} style={styles.flex}>
                {mistake.right}
              </AppText>
            </View>
            <AppText variant="tiny" color={theme.colors.textMuted}>
              {mistake.why}
            </AppText>
          </View>
        ))}
      </Card>

      <AppText variant="subheading" style={styles.sectionTitle}>
        Quick check
      </AppText>
      {lesson.quiz.map((question, questionIndex) => {
        const chosen = answers[questionIndex];
        return (
          <Card key={question.prompt} style={styles.questionCard}>
            <View style={styles.questionHeader}>
              <AppText variant="tiny" color={theme.colors.textSoft}>
                QUESTION {questionIndex + 1}
              </AppText>
              {submitted ? (
                <Badge
                  label={chosen === question.correctIndex ? 'Correct' : 'Review'}
                  tone={chosen === question.correctIndex ? 'success' : 'danger'}
                />
              ) : null}
            </View>
            <AppText variant="bodyStrong">{question.prompt}</AppText>
            <View style={styles.options}>
              {question.options.map((option, optionIndex) => {
                const selected = chosen === optionIndex;
                const isCorrect = optionIndex === question.correctIndex;
                const showCorrect = submitted && isCorrect;
                const showWrong = submitted && selected && !isCorrect;
                return (
                  <Pressable
                    key={option}
                    onPress={() => choose(questionIndex, optionIndex)}
                    accessibilityRole="radio"
                    accessibilityLabel={option}
                    accessibilityState={{ selected, disabled: submitted }}
                    style={({ pressed }) => [
                      styles.option,
                      {
                        borderColor: showCorrect
                          ? theme.colors.success
                          : showWrong
                            ? theme.colors.danger
                            : selected
                              ? theme.colors.primary
                              : theme.colors.border,
                        backgroundColor: showCorrect
                          ? theme.colors.successSoft
                          : showWrong
                            ? theme.colors.dangerSoft
                            : selected
                              ? theme.colors.primarySoft
                              : theme.colors.surface,
                        opacity: pressed ? 0.8 : 1,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.radio,
                        {
                          borderColor: selected || showCorrect ? theme.colors.primary : theme.colors.textSoft,
                          backgroundColor: selected || showCorrect ? theme.colors.primary : 'transparent',
                        },
                      ]}
                    />
                    <AppText variant="small" style={styles.flex}>
                      {option}
                    </AppText>
                  </Pressable>
                );
              })}
            </View>
            {submitted ? (
              <AppText variant="small" color={theme.colors.textMuted}>
                {question.explanation}
              </AppText>
            ) : null}
          </Card>
        );
      })}

      {submitted ? (
        <Card style={[styles.resultCard, { borderColor: score >= 70 ? theme.colors.success : theme.colors.warning }]}>
          <AppText variant="display" color={score >= 70 ? theme.colors.success : theme.colors.warning}>
            {score}%
          </AppText>
          <AppText variant="subheading">
            {correctCount} of {lesson.quiz.length} correct
          </AppText>
          <AppText variant="small" color={theme.colors.textMuted} align="center">
            Your best score for this lesson is saved. You can revisit the rules and try again.
          </AppText>
          <Button label="Try again" variant="secondary" icon="refresh" onPress={retry} />
        </Card>
      ) : (
        <Button
          label={`Check answers (${answeredCount}/${lesson.quiz.length})`}
          icon="checkmark-done"
          onPress={submit}
          loading={saving}
          disabled={answeredCount < lesson.quiz.length}
          style={styles.submit}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  goal: { padding: 13 },
  goalRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  easyCard: { marginTop: 10, gap: 7, borderWidth: 1 },
  easyHeader: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  rememberCard: { marginTop: 14, gap: 7, borderWidth: 1 },
  ruleCard: { marginTop: 10, gap: 8 },
  ruleHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 9 },
  number: { width: 24, height: 24, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  exampleBox: { gap: 3, padding: 11, borderRadius: 11, backgroundColor: 'rgba(120,134,153,0.08)' },
  exampleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  listenButton: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -3,
  },
  sectionTitle: { marginTop: 24, marginBottom: 8 },
  mistakeCard: { gap: 15 },
  mistake: { gap: 4 },
  mistakeLine: { flexDirection: 'row', gap: 7, alignItems: 'flex-start' },
  questionCard: { marginBottom: 10, gap: 9 },
  questionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  options: { gap: 8 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    borderWidth: 1,
    borderRadius: 12,
    padding: 11,
    minHeight: 44,
  },
  radio: { width: 15, height: 15, borderRadius: 8, borderWidth: 2 },
  submit: { marginTop: 10 },
  resultCard: { marginTop: 10, alignItems: 'center', gap: 7, borderWidth: 1, paddingVertical: 24 },
});
