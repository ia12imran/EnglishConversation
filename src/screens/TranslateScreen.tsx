import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { useNavigation } from '../navigation/NavigationContext';
import { useAsync } from '../hooks/useAsync';
import { getRandomQuizWords } from '../db/vocabularyRepo';
import { recordPracticeResult } from '../db/progressRepo';
import { compareTranslation, isTranslationAccepted, type TranslationComparison } from '../lib/translation';
import { categoryLabel } from '../constants';
import type { VocabularyWord } from '../types';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { TextField } from '../components/TextField';
import { ProgressBar } from '../components/ProgressBar';
import { EmptyState } from '../components/EmptyState';

interface Attempt {
  wordId: number;
  prompt: string;
  expected: string;
  given: string;
  accepted: boolean;
  score: number;
}

export function TranslateScreen({
  direction,
  wordId,
}: {
  direction: 'hi-en' | 'en-hi';
  wordId?: number;
}) {
  const theme = useTheme();
  const navigation = useNavigation();
  const state = useAsync<VocabularyWord[]>(async () => {
    const words = await getRandomQuizWords(24);
    if (wordId) {
      const first = words.find((word) => word.id === wordId);
      if (first) return [first, ...words.filter((word) => word.id !== wordId)];
    }
    return words;
  }, [wordId, direction]);

  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [comparison, setComparison] = useState<TranslationComparison | null>(null);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [finished, setFinished] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setIndex(0);
    setAnswer('');
    setComparison(null);
    setAttempts([]);
    setFinished(false);
  }, [state.data]);

  const words = state.data ?? [];
  const word = words[index];
  const isHindiToEnglish = direction === 'hi-en';
  const prompt = word ? (isHindiToEnglish ? word.hindiMeaning ?? '' : word.word) : '';
  const expected = word ? (isHindiToEnglish ? word.word : word.hindiMeaning ?? '') : '';

  const check = async () => {
    if (!word) return;
    if (!answer.trim()) {
      Alert.alert('Type an answer first', 'Write your best translation, even if you are unsure.');
      return;
    }
    setBusy(true);
    try {
      const result = compareTranslation(answer, expected);
      const accepted = isTranslationAccepted(result);
      setComparison(result);
      const attempt: Attempt = {
        wordId: word.id,
        prompt,
        expected,
        given: answer.trim(),
        accepted,
        score: result.score,
      };
      setAttempts((current) => [...current, attempt]);
      await recordPracticeResult({
        wordId: word.id,
        mode: isHindiToEnglish ? 'translate_hi_en' : 'translate_en_hi',
        outcome: accepted ? 'correct' : result.verdict === 'partial' ? 'partial' : 'incorrect',
        score: result.score,
        details: { direction },
      });
    } catch (error) {
      Alert.alert('Could not check this answer', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setBusy(false);
    }
  };

  const next = () => {
    if (index + 1 >= words.length) {
      setFinished(true);
      return;
    }
    setIndex((value) => value + 1);
    setAnswer('');
    setComparison(null);
  };

  const restart = () => {
    setIndex(0);
    setAnswer('');
    setComparison(null);
    setAttempts([]);
    setFinished(false);
    state.reload();
  };

  const title = isHindiToEnglish ? 'Hindi → English' : 'English → Hindi';

  if (state.loading) {
    return (
      <Screen title={title} back scroll={false}>
        <View style={styles.center}>
          <ActivityIndicator color={theme.colors.primary} />
          <AppText variant="small" color={theme.colors.textMuted}>
            Preparing translation prompts…
          </AppText>
        </View>
      </Screen>
    );
  }

  if (state.error) {
    return (
      <Screen title={title} back>
        <Card>
          <EmptyState
            icon="alert-circle-outline"
            title="Could not load translation practice"
            message={state.error}
            actionLabel="Try again"
            onAction={state.reload}
          />
        </Card>
      </Screen>
    );
  }

  if (words.length === 0) {
    return (
      <Screen title={title} back>
        <Card>
          <EmptyState
            icon="language-outline"
            title="Hindi meanings are needed"
            message="This mode uses saved Hindi meanings. Add them manually or import a list that already includes Hindi."
            actionLabel="Import vocabulary"
            onAction={() => navigation.push({ name: 'import' })}
          />
        </Card>
      </Screen>
    );
  }

  if (finished || !word) {
    const correct = attempts.filter((attempt) => attempt.accepted).length;
    const percent = attempts.length === 0 ? 0 : Math.round((correct / attempts.length) * 100);
    return (
      <Screen title="Translation results" back onBack={navigation.pop}>
        <Card style={styles.resultCard}>
          <View style={[styles.resultIcon, { backgroundColor: theme.colors.primarySoft }]}>
            <Ionicons name="language" size={30} color={theme.colors.primary} />
          </View>
          <AppText variant="display" color={theme.colors.primary}>
            {percent}%
          </AppText>
          <AppText variant="heading">
            {correct} of {attempts.length} accepted
          </AppText>
          <AppText variant="small" color={theme.colors.textMuted} align="center">
            Word-overlap scoring is strict. A different but correct paraphrase may be marked as partial; always
            read the model answer.
          </AppText>
        </Card>

        {attempts.map((attempt, attemptIndex) => (
          <Card key={`${attempt.wordId}-${attemptIndex}`} style={styles.reviewCard}>
            <View style={styles.reviewHeader}>
              <Badge
                label={attempt.accepted ? 'Accepted' : attempt.score > 0 ? 'Partial' : 'Review'}
                tone={attempt.accepted ? 'success' : attempt.score > 0 ? 'warning' : 'danger'}
              />
              <AppText variant="tiny" color={theme.colors.textSoft}>
                {attempt.score}%
              </AppText>
            </View>
            <AppText variant="small" color={theme.colors.textSoft}>
              {attempt.prompt}
            </AppText>
            <AppText variant="small">{attempt.given}</AppText>
            <AppText variant="small" color={theme.colors.success}>
              Model answer: {attempt.expected}
            </AppText>
          </Card>
        ))}

        <View style={styles.actions}>
          <Button label="Practise again" icon="refresh" onPress={restart} style={styles.flex} />
          <Button label="Done" variant="secondary" onPress={navigation.pop} style={styles.flex} />
        </View>
      </Screen>
    );
  }

  const resultTone = !comparison
    ? 'primary'
    : comparison.verdict === 'strong'
      ? 'success'
      : comparison.verdict === 'partial'
        ? 'warning'
        : 'danger';

  return (
    <Screen
      title={title}
      back
      subtitle={`Prompt ${index + 1} of ${words.length}`}
      right={<Badge label={isHindiToEnglish ? 'Recall English' : 'Recall Hindi'} tone="primary" />}
    >
      <ProgressBar value={(index + (comparison ? 1 : 0)) / words.length} height={6} />

      <Card style={styles.promptCard}>
        <View style={styles.promptHeader}>
          <AppText variant="tiny" color={theme.colors.textSoft}>
            {isHindiToEnglish ? 'HINDI MEANING' : 'ENGLISH WORD'}
          </AppText>
          <Badge label={categoryLabel(word.category)} tone="neutral" />
        </View>
        <AppText
          variant={isHindiToEnglish ? 'title' : 'display'}
          color={isHindiToEnglish ? theme.colors.hindi : theme.colors.text}
        >
          {prompt}
        </AppText>
        {!isHindiToEnglish && word.partOfSpeech ? (
          <AppText variant="small" color={theme.colors.textSoft}>
            {word.partOfSpeech} · Write the Hindi meaning you saved.
          </AppText>
        ) : null}
        {isHindiToEnglish && word.definition ? (
          <AppText variant="small" color={theme.colors.textMuted}>
            Definition hint: {word.definition}
          </AppText>
        ) : null}
      </Card>

      <TextField
        label={isHindiToEnglish ? 'English answer' : 'Hindi answer'}
        value={answer}
        onChangeText={setAnswer}
        editable={!comparison}
        placeholder={isHindiToEnglish ? 'Type the English word…' : 'हिंदी में अर्थ लिखें…'}
        autoCapitalize="none"
        autoCorrect={false}
        onFocus={() => undefined}
        hint={
          direction === 'en-hi'
            ? 'Use the Hindi meaning exactly as saved if possible. Synonyms may be marked partial.'
            : 'Spelling and word choice matter here.'
        }
        style={styles.answerInput}
      />

      {!comparison ? (
        <Button
          label="Check answer"
          icon="checkmark-circle-outline"
          onPress={check}
          loading={busy}
          disabled={!answer.trim()}
          style={styles.full}
        />
      ) : (
        <Card
          style={[
            styles.feedback,
            {
              borderColor:
                resultTone === 'success'
                  ? theme.colors.success
                  : resultTone === 'warning'
                    ? theme.colors.warning
                    : theme.colors.danger,
            },
          ]}
        >
          <View style={styles.feedbackHeader}>
            <View>
              <AppText variant="smallStrong">
                {comparison.verdict === 'strong'
                  ? 'Accepted'
                  : comparison.verdict === 'partial'
                    ? 'Partly matches'
                    : 'Needs another look'}
              </AppText>
              <AppText variant="tiny" color={theme.colors.textSoft}>
                Word-overlap score {comparison.score}%
              </AppText>
            </View>
            <Badge
              label={comparison.verdict === 'strong' ? 'Strong' : comparison.verdict === 'partial' ? 'Partial' : 'Review'}
              tone={resultTone}
            />
          </View>
          <AppText variant="small" color={theme.colors.textMuted}>
            {comparison.note}
          </AppText>
          {comparison.missingWords.length > 0 ? (
            <AppText variant="small" color={theme.colors.textSoft}>
              Missing from your answer: {comparison.missingWords.join(', ')}
            </AppText>
          ) : null}
          <View style={styles.modelBox}>
            <AppText variant="tiny" color={theme.colors.textSoft}>
              MODEL ANSWER
            </AppText>
            <AppText variant={direction === 'en-hi' ? 'hindi' : 'bodyStrong'} color={direction === 'en-hi' ? theme.colors.hindi : theme.colors.text}>
              {expected}
            </AppText>
          </View>
          {word.definition ? (
            <AppText variant="small" color={theme.colors.textMuted}>
              {word.definition}
            </AppText>
          ) : null}
        </Card>
      )}

      {comparison ? (
        <Button
          label={index + 1 >= words.length ? 'See results' : 'Next prompt'}
          icon="arrow-forward"
          onPress={next}
          style={styles.full}
        />
      ) : null}

      <AppText variant="tiny" color={theme.colors.textSoft} align="center" style={styles.footnote}>
        Translation comparison is deterministic and based on word overlap. It does not understand every valid
        paraphrase and is not a fluency score.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 30 },
  full: { marginTop: 14 },
  flex: { flex: 1 },
  promptCard: { marginTop: 16, gap: 8, padding: 18 },
  promptHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  answerInput: { marginTop: 16 },
  feedback: { marginTop: 16, gap: 9, borderWidth: 1 },
  feedbackHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  modelBox: { gap: 2, padding: 11, borderRadius: 11, backgroundColor: 'rgba(120,134,153,0.08)' },
  footnote: { marginTop: 16, paddingHorizontal: 10 },
  resultCard: { alignItems: 'center', gap: 7, paddingVertical: 26 },
  resultIcon: {
    width: 62,
    height: 62,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  reviewCard: { marginTop: 10, gap: 4 },
  reviewHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 14 },
});
