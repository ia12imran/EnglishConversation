import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../theme/ThemeProvider';
import { useNavigation } from '../navigation/NavigationContext';
import { useAsync } from '../hooks/useAsync';
import { getRandomQuizWords } from '../db/vocabularyRepo';
import { recordPracticeResult } from '../db/progressRepo';
import { buildFillBlankOnly, buildQuiz, calculateQuizScore, wordsWithExamples } from '../lib/quiz';
import type { QuizBuildResult } from '../lib/quiz';
import type { QuizAnswer, QuizQuestion } from '../types';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { ProgressBar } from '../components/ProgressBar';
import { EmptyState } from '../components/EmptyState';

const QUESTION_COUNT = 12;

export function QuizScreen({ kind }: { kind: 'mcq' | 'fill' }) {
  const theme = useTheme();
  const navigation = useNavigation();
  const state = useAsync<QuizBuildResult>(async () => {
    const words = await getRandomQuizWords(80, kind === 'fill');
    const prepared = wordsWithExamples(words);
    return kind === 'fill'
      ? buildFillBlankOnly(prepared, QUESTION_COUNT)
      : buildQuiz(prepared, QUESTION_COUNT);
  }, [kind]);

  const [index, setIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [answers, setAnswers] = useState<QuizAnswer[]>([]);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    setIndex(0);
    setSelected(null);
    setAnswers([]);
    setFinished(false);
  }, [state.data]);

  const questions = state.data?.questions ?? [];
  const question: QuizQuestion | undefined = questions[index];

  const result = useMemo(() => calculateQuizScore(answers), [answers]);

  const selectOption = (optionIndex: number) => {
    if (!question || selected !== null) return;
    setSelected(optionIndex);
    const correct = optionIndex === question.correctIndex;
    Haptics.notificationAsync(
      correct ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error,
    ).catch(() => undefined);

    const answer: QuizAnswer = {
      questionId: question.id,
      wordId: question.wordId,
      correct,
      selectedIndex: optionIndex,
      correctIndex: question.correctIndex,
    };
    setAnswers((current) => [...current, answer]);

    if (question.wordId !== null) {
      recordPracticeResult({
        wordId: question.wordId,
        mode: kind === 'fill' ? 'fill_blank' : 'quiz',
        outcome: correct ? 'correct' : 'incorrect',
        score: correct ? 100 : 0,
        details: { questionType: question.type },
      }).catch(() => undefined);
    }
  };

  const next = () => {
    if (selected === null) return;
    if (index + 1 >= questions.length) {
      setFinished(true);
      return;
    }
    setIndex((value) => value + 1);
    setSelected(null);
  };

  const restart = () => {
    setIndex(0);
    setSelected(null);
    setAnswers([]);
    setFinished(false);
    state.reload();
  };

  const title = kind === 'fill' ? 'Fill in the blanks' : 'Multiple-choice quiz';

  if (state.loading) {
    return (
      <Screen title={title} back scroll={false}>
        <View style={styles.center}>
          <ActivityIndicator color={theme.colors.primary} />
          <AppText variant="small" color={theme.colors.textMuted}>
            Preparing questions from your words…
          </AppText>
        </View>
      </Screen>
    );
  }

  if (state.error) {
    return (
      <Screen title={title} back>
        <Card style={styles.centerCard}>
          <EmptyState
            icon="alert-circle-outline"
            title="Could not build this quiz"
            message={state.error}
            actionLabel="Try again"
            onAction={state.reload}
          />
        </Card>
      </Screen>
    );
  }

  if (questions.length === 0) {
    return (
      <Screen title={title} back>
        <Card>
          <EmptyState
            icon="help-circle-outline"
            title="Not enough word data yet"
            message={
              state.data?.reason ??
              'Add more words with Hindi meanings and examples, then come back to this quiz.'
            }
            actionLabel="Import vocabulary"
            onAction={() => navigation.push({ name: 'import' })}
          />
        </Card>
        <Button label="Back to practice" variant="secondary" onPress={navigation.pop} style={styles.full} />
      </Screen>
    );
  }

  if (finished) {
    const percent = result.percent;
    const tone = percent >= 80 ? 'success' : percent >= 50 ? 'warning' : 'danger';
    const softColor =
      tone === 'success'
        ? theme.colors.successSoft
        : tone === 'warning'
          ? theme.colors.warningSoft
          : theme.colors.dangerSoft;
    return (
      <Screen title="Quiz results" back onBack={navigation.pop}>
        <Card style={[styles.resultCard, { borderColor: theme.colors[tone] }]}>
          <View style={[styles.resultIcon, { backgroundColor: softColor }]}>
            <Ionicons
              name={percent >= 80 ? 'trophy-outline' : percent >= 50 ? 'trending-up-outline' : 'refresh-outline'}
              size={30}
              color={theme.colors[tone]}
            />
          </View>
          <AppText variant="display" color={theme.colors[tone]}>
            {percent}%
          </AppText>
          <AppText variant="heading">
            {result.correct} of {result.total} correct
          </AppText>
          <AppText variant="small" color={theme.colors.textMuted} align="center">
            {percent >= 80
              ? 'Strong recall. The words you missed will return sooner for revision.'
              : percent >= 50
                ? 'Useful practice. Review the explanations below and try again tomorrow.'
                : 'This is useful information, not a failure. Review the corrections and try a shorter session.'}
          </AppText>
        </Card>

        <View style={styles.summaryRow}>
          <Card style={styles.summaryTile}>
            <AppText variant="heading" color={theme.colors.success}>
              {result.correct}
            </AppText>
            <AppText variant="tiny" color={theme.colors.textMuted}>
              Correct
            </AppText>
          </Card>
          <Card style={styles.summaryTile}>
            <AppText variant="heading" color={theme.colors.danger}>
              {result.total - result.correct}
            </AppText>
            <AppText variant="tiny" color={theme.colors.textMuted}>
              Incorrect
            </AppText>
          </Card>
        </View>

        <AppText variant="subheading" style={styles.reviewTitle}>
          Review your answers
        </AppText>
        {answers.map((answer, answerIndex) => {
          const answered = questions.find((item) => item.id === answer.questionId);
          if (!answered) return null;
          return (
            <Card key={answer.questionId} style={styles.reviewCard}>
              <View style={styles.reviewHeader}>
                <Badge label={answer.correct ? 'Correct' : 'Review'} tone={answer.correct ? 'success' : 'danger'} />
                <AppText variant="tiny" color={theme.colors.textSoft}>
                  Q{answerIndex + 1}
                </AppText>
              </View>
              <AppText variant="smallStrong">{answered.prompt}</AppText>
              <AppText variant="small" color={theme.colors.success}>
                Correct: {answered.options[answered.correctIndex]}
              </AppText>
              {!answer.correct && answer.selectedIndex !== null ? (
                <AppText variant="small" color={theme.colors.danger}>
                  You chose: {answered.options[answer.selectedIndex]}
                </AppText>
              ) : null}
              <AppText variant="small" color={theme.colors.textMuted}>
                {answered.explanation}
              </AppText>
            </Card>
          );
        })}

        <View style={styles.actions}>
          <Button label="Practise again" icon="refresh" onPress={restart} style={styles.flex} />
          <Button
            label="Back to practice"
            variant="secondary"
            onPress={navigation.pop}
            style={styles.flex}
          />
        </View>
      </Screen>
    );
  }

  if (!question) return null;

  return (
    <Screen title={title} back subtitle={`Question ${index + 1} of ${questions.length}`}>
      <ProgressBar value={(index + (selected === null ? 0 : 1)) / questions.length} height={6} />
      <Card style={styles.questionCard}>
        <View style={styles.questionMeta}>
          <Badge
            label={
              question.type === 'fill_blank'
                ? 'Fill the gap'
                : question.type === 'reverse_meaning'
                  ? 'Find the word'
                  : question.type === 'collocation'
                    ? 'Collocation'
                    : 'Meaning'
            }
            tone="primary"
          />
          {question.hint ? <AppText variant="tiny" color={theme.colors.textSoft}>{question.hint}</AppText> : null}
        </View>
        <AppText variant="heading" style={styles.prompt}>
          {question.prompt}
        </AppText>
      </Card>

      <View style={styles.options}>
        {question.options.map((option, optionIndex) => {
          const isCorrect = optionIndex === question.correctIndex;
          const isSelected = selected === optionIndex;
          const showResult = selected !== null;
          const border = showResult && isCorrect
            ? theme.colors.success
            : showResult && isSelected
              ? theme.colors.danger
              : theme.colors.border;
          const background = showResult && isCorrect
            ? theme.colors.successSoft
            : showResult && isSelected
              ? theme.colors.dangerSoft
              : theme.colors.surface;
          return (
            <Pressable
              key={`${question.id}-${optionIndex}`}
              onPress={() => selectOption(optionIndex)}
              accessibilityRole="button"
              accessibilityLabel={option}
              accessibilityState={{ selected: isSelected, disabled: selected !== null }}
              style={({ pressed }) => [
                styles.option,
                { borderColor: border, backgroundColor: background, opacity: pressed ? 0.8 : 1 },
              ]}
            >
              <View
                style={[
                  styles.optionLetter,
                  {
                    backgroundColor:
                      showResult && isCorrect
                        ? theme.colors.success
                        : showResult && isSelected
                          ? theme.colors.danger
                          : theme.colors.surfaceAlt,
                  },
                ]}
              >
                {showResult && isCorrect ? (
                  <Ionicons name="checkmark" size={15} color="#FFFFFF" />
                ) : showResult && isSelected ? (
                  <Ionicons name="close" size={15} color="#FFFFFF" />
                ) : (
                  <AppText variant="tiny" color={theme.colors.textMuted}>
                    {String.fromCharCode(65 + optionIndex)}
                  </AppText>
                )}
              </View>
              <AppText variant="body" style={styles.optionText}>
                {option}
              </AppText>
            </Pressable>
          );
        })}
      </View>

      {selected !== null ? (
        <Card
          style={[
            styles.feedback,
            {
              borderColor: selected === question.correctIndex ? theme.colors.success : theme.colors.warning,
              backgroundColor:
                selected === question.correctIndex ? theme.colors.successSoft : theme.colors.warningSoft,
            },
          ]}
        >
          <View style={styles.feedbackHeader}>
            <Ionicons
              name={selected === question.correctIndex ? 'checkmark-circle' : 'information-circle'}
              size={20}
              color={selected === question.correctIndex ? theme.colors.success : theme.colors.warning}
            />
            <AppText variant="smallStrong">
              {selected === question.correctIndex ? 'Correct' : 'Not quite'}
            </AppText>
          </View>
          <AppText variant="small" color={theme.colors.textMuted}>
            {question.explanation}
          </AppText>
        </Card>
      ) : null}

      <Button
        label={index + 1 >= questions.length ? 'See results' : 'Next question'}
        onPress={next}
        disabled={selected === null}
        icon="arrow-forward"
        style={styles.next}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 30 },
  centerCard: { marginTop: 20 },
  questionCard: { marginTop: 16, gap: 12, padding: 18 },
  questionMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  prompt: { fontSize: 22, lineHeight: 29 },
  options: { gap: 10, marginTop: 14 },
  option: {
    minHeight: 58,
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  optionLetter: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionText: { flex: 1 },
  feedback: { marginTop: 14, gap: 7, padding: 14 },
  feedbackHeader: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  next: { marginTop: 18 },
  resultCard: { alignItems: 'center', gap: 7, borderWidth: 1, paddingVertical: 26 },
  resultIcon: {
    width: 62,
    height: 62,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  summaryRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  summaryTile: { flex: 1, alignItems: 'center', gap: 2 },
  reviewTitle: { marginTop: 22, marginBottom: 4 },
  reviewCard: { marginBottom: 10, gap: 5 },
  reviewHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  flex: { flex: 1 },
  full: { marginTop: 12 },
});
