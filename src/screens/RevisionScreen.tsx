import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { useAppSettings } from '../state/AppProvider';
import { useNavigation } from '../navigation/NavigationContext';
import { useAsync } from '../hooks/useAsync';
import { getPlanWordIds, getWordsByIds } from '../db/vocabularyRepo';
import { reviewWordSrs } from '../db/progressRepo';
import { speakEnglish } from '../services/tts';
import { categoryLabel, CONTEXT_LABELS } from '../constants';
import type { VocabularyWord } from '../types';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { ProgressBar } from '../components/ProgressBar';
import { EmptyState } from '../components/EmptyState';

const RATINGS: Array<{ quality: number; label: string; detail: string; color: 'danger' | 'warning' | 'primary' | 'success' }> = [
  { quality: 1, label: 'Again', detail: 'Forgot it', color: 'danger' },
  { quality: 3, label: 'Hard', detail: 'With effort', color: 'warning' },
  { quality: 4, label: 'Good', detail: 'Recalled', color: 'primary' },
  { quality: 5, label: 'Easy', detail: 'Very easy', color: 'success' },
];

export function RevisionScreen() {
  const theme = useTheme();
  const { settings } = useAppSettings();
  const navigation = useNavigation();
  const state = useAsync<VocabularyWord[]>(async () => {
    const ids = await getPlanWordIds('due', 30);
    if (ids.length === 0) return [];
    return getWordsByIds(ids);
  }, []);

  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reviewed, setReviewed] = useState(0);
  const [finished, setFinished] = useState(false);

  const words = state.data ?? [];
  const word = words[index];

  const rate = async (quality: number) => {
    if (!word || busy) return;
    setBusy(true);
    try {
      await reviewWordSrs(word.id, quality);
      setReviewed((value) => value + 1);
      if (index + 1 >= words.length) {
        setFinished(true);
      } else {
        setIndex((value) => value + 1);
        setRevealed(false);
      }
    } catch (error) {
      Alert.alert('Could not save this review', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setBusy(false);
    }
  };

  if (state.loading) {
    return (
      <Screen title="Spaced revision" back scroll={false}>
        <View style={styles.center}>
          <ActivityIndicator color={theme.colors.primary} />
          <AppText variant="small" color={theme.colors.textMuted}>
            Checking your revision queue…
          </AppText>
        </View>
      </Screen>
    );
  }

  if (state.error) {
    return (
      <Screen title="Spaced revision" back>
        <Card>
          <EmptyState
            icon="alert-circle-outline"
            title="Could not load revision"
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
      <Screen title="Spaced revision" back>
        <Card>
          <EmptyState
            icon="checkmark-done-outline"
            title="Nothing is due right now"
            message="Revision is scheduled from your quiz, translation, sentence, and previous revision results. Study new words or come back later."
            actionLabel="Practice another mode"
            onAction={() => navigation.switchTab('practice')}
          />
        </Card>
        <Button label="Back" variant="secondary" onPress={navigation.pop} style={styles.full} />
      </Screen>
    );
  }

  if (finished || !word) {
    return (
      <Screen title="Revision complete" back onBack={navigation.pop}>
        <Card style={styles.doneCard}>
          <View style={[styles.doneIcon, { backgroundColor: theme.colors.successSoft }]}>
            <Ionicons name="checkmark-done" size={32} color={theme.colors.success} />
          </View>
          <AppText variant="title">{reviewed} word{reviewed === 1 ? '' : 's'} reviewed</AppText>
          <AppText variant="small" color={theme.colors.textMuted} align="center">
            Each rating updates the next review date. Words rated “Again” come back in about ten minutes;
            stronger recall moves further into the future.
          </AppText>
        </Card>
        <View style={styles.actions}>
          <Button
            label="Check again"
            variant="secondary"
            icon="refresh"
            onPress={() => {
              setIndex(0);
              setReviewed(0);
              setRevealed(false);
              setFinished(false);
              state.reload();
            }}
            style={styles.flex}
          />
          <Button label="Done" icon="checkmark" onPress={navigation.pop} style={styles.flex} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen
      title="Spaced revision"
      back
      subtitle={`Card ${index + 1} of ${words.length}`}
      right={
        <Badge
          label={word.progress.masteryScore > 0 ? `${Math.round(word.progress.masteryScore)}% mastery` : 'Due'}
          tone={word.progress.masteryScore >= 70 ? 'success' : 'warning'}
        />
      }
    >
      <ProgressBar value={index / Math.max(words.length, 1)} height={6} />

      <Card style={styles.wordCard}>
        <View style={styles.wordHeader}>
          <View style={styles.wordText}>
            <AppText variant="display" style={styles.word}>
              {word.word}
            </AppText>
            <View style={styles.metaRow}>
              {word.partOfSpeech ? (
                <AppText variant="small" color={theme.colors.textSoft}>
                  {word.partOfSpeech}
                </AppText>
              ) : null}
              <View style={[styles.dot, { backgroundColor: theme.colors.textSoft }]} />
              <AppText variant="small" color={theme.colors.textSoft}>
                {categoryLabel(word.category)}
              </AppText>
            </View>
          </View>
          <Pressable
            onPress={() => speakEnglish(word.word, settings.ttsRate)}
            accessibilityRole="button"
            accessibilityLabel={`Hear ${word.word}`}
            style={({ pressed }) => [
              styles.speakButton,
              { backgroundColor: theme.colors.primarySoft, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Ionicons name="volume-high" size={21} color={theme.colors.primary} />
          </Pressable>
        </View>

        {!revealed ? (
          <View style={styles.promptBox}>
            <Ionicons name="eye-outline" size={18} color={theme.colors.textSoft} />
            <AppText variant="small" color={theme.colors.textMuted}>
              Say the meaning and one office sentence in your head, then reveal the answer.
            </AppText>
          </View>
        ) : (
          <View style={styles.answer}>
            {word.hindiMeaning ? (
              <AppText variant="hindi" color={theme.colors.hindi}>
                {word.hindiMeaning}
              </AppText>
            ) : (
              <AppText variant="small" color={theme.colors.warning}>
                No Hindi meaning saved for this word. Add one from its detail page.
              </AppText>
            )}
            {word.definition ? <AppText variant="body">{word.definition}</AppText> : null}
            {word.formalityNote ? (
              <AppText variant="small" color={theme.colors.textMuted}>
                Tone: {word.formalityNote}
              </AppText>
            ) : null}

            {word.examples.length > 0 ? (
              <View style={styles.examples}>
                <AppText variant="smallStrong">Examples</AppText>
                {word.examples.slice(0, 3).map((example) => (
                  <View key={example.id} style={styles.example}>
                    <AppText variant="tiny" color={theme.colors.primary}>
                      {CONTEXT_LABELS[example.context] ?? example.context}
                    </AppText>
                    <AppText variant="small">{example.english}</AppText>
                    {settings.showHindi && example.hindi ? (
                      <AppText variant="small" color={theme.colors.hindi}>
                        {example.hindi}
                      </AppText>
                    ) : null}
                  </View>
                ))}
              </View>
            ) : null}

            {word.collocations.length > 0 ? (
              <View style={styles.listBlock}>
                <AppText variant="smallStrong">Natural combinations</AppText>
                <AppText variant="small" color={theme.colors.textMuted}>
                  {word.collocations.join(' · ')}
                </AppText>
              </View>
            ) : null}

            {word.commonMistakes.length > 0 ? (
              <View style={styles.listBlock}>
                <AppText variant="smallStrong">Common mistakes</AppText>
                {word.commonMistakes.map((mistake) => (
                  <AppText key={mistake} variant="small" color={theme.colors.textMuted}>
                    • {mistake}
                  </AppText>
                ))}
              </View>
            ) : null}
          </View>
        )}
      </Card>

      {!revealed ? (
        <Button label="Show answer" icon="eye-outline" onPress={() => setRevealed(true)} style={styles.full} />
      ) : (
        <>
          <AppText variant="smallStrong" align="center" style={styles.rateLabel}>
            How well did you remember?
          </AppText>
          <View style={styles.ratings}>
            {RATINGS.map((rating) => {
              const color =
                rating.color === 'danger'
                  ? theme.colors.danger
                  : rating.color === 'warning'
                    ? theme.colors.warning
                    : rating.color === 'success'
                      ? theme.colors.success
                      : theme.colors.primary;
              const soft =
                rating.color === 'danger'
                  ? theme.colors.dangerSoft
                  : rating.color === 'warning'
                    ? theme.colors.warningSoft
                    : rating.color === 'success'
                      ? theme.colors.successSoft
                      : theme.colors.primarySoft;
              return (
                <Pressable
                  key={rating.quality}
                  onPress={() => rate(rating.quality)}
                  disabled={busy}
                  accessibilityRole="button"
                  accessibilityLabel={`${rating.label}: ${rating.detail}`}
                  style={({ pressed }) => [
                    styles.rateButton,
                    { backgroundColor: soft, borderColor: color, opacity: busy ? 0.5 : pressed ? 0.75 : 1 },
                  ]}
                >
                  <AppText variant="smallStrong" color={color}>
                    {rating.label}
                  </AppText>
                  <AppText variant="tiny" color={theme.colors.textMuted}>
                    {rating.detail}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        </>
      )}

      <AppText variant="tiny" color={theme.colors.textSoft} align="center" style={styles.footnote}>
        Ratings update a transparent SM-2-style schedule. They are not a certified measurement of fluency.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 30 },
  full: { marginTop: 14 },
  doneCard: { alignItems: 'center', gap: 9, paddingVertical: 30 },
  doneIcon: {
    width: 64,
    height: 64,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  actions: { flexDirection: 'row', gap: 10, marginTop: 14 },
  flex: { flex: 1 },
  wordCard: { marginTop: 16, gap: 16, padding: 18 },
  wordHeader: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  wordText: { flex: 1, gap: 4 },
  word: { fontSize: 34, lineHeight: 40 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  dot: { width: 3, height: 3, borderRadius: 2 },
  speakButton: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  promptBox: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(120,134,153,0.08)',
  },
  answer: { gap: 10 },
  examples: { gap: 7 },
  example: { gap: 2, paddingLeft: 3 },
  listBlock: { gap: 3 },
  rateLabel: { marginTop: 20, marginBottom: 8 },
  ratings: { flexDirection: 'row', gap: 7 },
  rateButton: {
    flex: 1,
    minHeight: 62,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    padding: 6,
  },
  footnote: { marginTop: 16, paddingHorizontal: 10 },
});
