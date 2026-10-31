import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { useAppSettings } from '../state/AppProvider';
import { useNavigation } from '../navigation/NavigationContext';
import { useAsync } from '../hooks/useAsync';
import { getRandomWordsWithExamples, getWord } from '../db/vocabularyRepo';
import { recordPracticeResult, saveSentenceSubmission } from '../db/progressRepo';
import { analyzeSentence } from '../lib/sentenceFeedback';
import { correctSentenceWithAi, AiUnavailableError } from '../services/ai';
import { speakEnglish } from '../services/tts';
import { categoryLabel, CONTEXT_LABELS } from '../constants';
import type { SentenceFeedback, VocabularyWord } from '../types';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { Chip } from '../components/Chip';
import { TextField } from '../components/TextField';
import { EmptyState } from '../components/EmptyState';

interface Data {
  words: VocabularyWord[];
  initial: VocabularyWord | null;
}

export function WriteSentenceScreen({ wordId }: { wordId?: number }) {
  const theme = useTheme();
  const { settings } = useAppSettings();
  const navigation = useNavigation();
  const state = useAsync<Data>(async () => {
    if (wordId) {
      const word = await getWord(wordId);
      return { words: word ? [word] : [], initial: word };
    }
    const words = await getRandomWordsWithExamples(24);
    return { words, initial: words[0] ?? null };
  }, [wordId]);

  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [feedback, setFeedback] = useState<SentenceFeedback | null>(null);
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const recordedText = useRef<string | null>(null);

  const words = state.data?.words ?? [];
  const word = words.find((entry) => entry.id === selectedId) ?? state.data?.initial ?? null;

  useEffect(() => {
    setSelectedId(null);
    setText('');
    setFeedback(null);
    recordedText.current = null;
  }, [wordId, state.data]);

  const prompt = word
    ? `Write one sentence using “${word.word}” in a workplace situation.`
    : 'Write a workplace sentence.';

  const persist = async (result: SentenceFeedback) => {
    if (!word) return;
    if (recordedText.current === text) return;
    recordedText.current = text;
    const outcome = result.score >= 70 ? 'correct' : result.score >= 40 ? 'partial' : 'incorrect';
    await saveSentenceSubmission({
      wordId: word.id,
      mode: 'write_sentence',
      prompt,
      original: text.trim(),
      corrected: result.corrected,
      score: result.score,
      issues: result.issues,
      source: result.source,
    });
    await recordPracticeResult({
      wordId: word.id,
      mode: 'write_sentence',
      outcome,
      score: result.score,
      details: { source: result.source, issueCount: result.issues.length },
    });
  };

  const checkOffline = async () => {
    if (!word) return;
    if (!text.trim()) {
      Alert.alert('Write a sentence first', 'Use the target word in a complete sentence.');
      return;
    }
    setBusy(true);
    try {
      const result = analyzeSentence(text, {
        targetWord: word.word,
        collocations: word.collocations,
        register: 'professional',
      });
      setFeedback(result);
      await persist(result);
    } catch (error) {
      Alert.alert('Could not check the sentence', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setBusy(false);
    }
  };

  const checkWithAi = async () => {
    if (!word || !text.trim()) {
      Alert.alert('Write a sentence first', 'Add a sentence before requesting AI feedback.');
      return;
    }
    if (!settings.aiEnabled || !settings.aiBackendUrl) {
      Alert.alert(
        'AI is not configured',
        'AI feedback is optional. Enable it in Settings and connect your own secure backend, or use the offline check.',
      );
      return;
    }
    setAiBusy(true);
    try {
      const result = await correctSentenceWithAi({
        sentence: text,
        word: word.word,
        hindi: word.hindiMeaning ?? '',
        context: 'office work',
      });
      setFeedback(result);
      await persist(result);
    } catch (error) {
      Alert.alert(
        'AI review unavailable',
        error instanceof AiUnavailableError
          ? error.message
          : error instanceof Error
            ? error.message
            : 'Try again later. Offline practice still works.',
      );
    } finally {
      setAiBusy(false);
    }
  };

  if (state.loading) {
    return (
      <Screen title="Write a sentence" back scroll={false}>
        <View style={styles.center}>
          <ActivityIndicator color={theme.colors.primary} />
          <AppText variant="small" color={theme.colors.textMuted}>
            Finding a word with examples…
          </AppText>
        </View>
      </Screen>
    );
  }

  if (!word) {
    return (
      <Screen title="Write a sentence" back>
        <Card>
          <EmptyState
            icon="create-outline"
            title="No practice word available"
            message="Import words with Hindi meanings and examples, then return to sentence practice."
            actionLabel="Import vocabulary"
            onAction={() => navigation.push({ name: 'import' })}
          />
        </Card>
      </Screen>
    );
  }

  const examples = word.examples.slice(0, 3);

  return (
    <Screen title="Write a sentence" back subtitle="Use the word in your own work context.">
      {words.length > 1 ? (
        <View style={styles.wordPicker}>
          <AppText variant="smallStrong" style={styles.pickerLabel}>
            Practice word
          </AppText>
          <View style={styles.chips}>
            {words.slice(0, 8).map((entry) => (
              <Chip
                key={entry.id}
                label={entry.word}
                selected={entry.id === word.id}
                onPress={() => {
                  setSelectedId(entry.id);
                  setText('');
                  setFeedback(null);
                  recordedText.current = null;
                }}
              />
            ))}
          </View>
        </View>
      ) : null}

      <Card style={styles.wordCard}>
        <View style={styles.wordHeader}>
          <View style={styles.wordText}>
            <AppText variant="title">{word.word}</AppText>
            <View style={styles.meta}>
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
            <Ionicons name="volume-high" size={20} color={theme.colors.primary} />
          </Pressable>
        </View>
        {settings.showHindi && word.hindiMeaning ? (
          <AppText variant="hindi" color={theme.colors.hindi}>
            {word.hindiMeaning}
          </AppText>
        ) : null}
        {word.definition ? (
          <AppText variant="small" color={theme.colors.textMuted}>
            {word.definition}
          </AppText>
        ) : null}
      </Card>

      {examples.length > 0 ? (
        <Card style={styles.examplesCard}>
          <AppText variant="smallStrong">Model examples</AppText>
          {examples.map((example) => (
            <View key={example.id} style={styles.example}>
              <View style={styles.exampleHeader}>
                <AppText variant="tiny" color={theme.colors.primary}>
                  {CONTEXT_LABELS[example.context] ?? example.context}
                </AppText>
                <Pressable
                  onPress={() => speakEnglish(example.english, settings.ttsRate)}
                  accessibilityRole="button"
                  accessibilityLabel="Hear example"
                  hitSlop={8}
                >
                  <Ionicons name="volume-medium-outline" size={17} color={theme.colors.textSoft} />
                </Pressable>
              </View>
              <AppText variant="small">{example.english}</AppText>
              {settings.showHindi && example.hindi ? (
                <AppText variant="small" color={theme.colors.textMuted}>
                  {example.hindi}
                </AppText>
              ) : null}
            </View>
          ))}
        </Card>
      ) : null}

      <View style={styles.promptRow}>
        <Ionicons name="pencil" size={18} color={theme.colors.primary} />
        <AppText variant="subheading" style={styles.promptText}>
          {prompt}
        </AppText>
      </View>
      <TextField
        label="Your sentence"
        value={text}
        onChangeText={setText}
        placeholder="Example: I will verify the login fix in the latest build this afternoon."
        multiline
        minHeight={126}
        hint={`${text.trim() ? text.trim().split(/\s+/).length : 0} words · at least 5 words recommended`}
      />

      <View style={styles.checkRow}>
        <Button
          label="Check offline"
          icon="shield-checkmark-outline"
          onPress={checkOffline}
          loading={busy}
          disabled={aiBusy}
          style={styles.flex}
        />
        <Button
          label="AI review"
          icon="sparkles-outline"
          variant="secondary"
          onPress={checkWithAi}
          loading={aiBusy}
          disabled={busy || !settings.aiEnabled}
          style={styles.flex}
        />
      </View>
      <AppText variant="tiny" color={theme.colors.textSoft} style={styles.disclaimer}>
        The offline check is rule-based and limited. It catches common patterns, not every grammar or meaning
        problem. AI review is optional and depends on your backend.
      </AppText>

      {feedback ? (
        <Card
          style={[
            styles.feedback,
            {
              borderColor: feedback.score >= 70 ? theme.colors.success : theme.colors.warning,
            },
          ]}
        >
          <View style={styles.feedbackHeader}>
            <View>
              <AppText variant="smallStrong">Automated feedback</AppText>
              <AppText variant="tiny" color={theme.colors.textSoft}>
                {feedback.source === 'ai' ? 'AI-assisted' : 'Offline rules'} · word overlap and pattern checks only
              </AppText>
            </View>
            <Badge
              label={`${Math.round(feedback.score)}/100`}
              tone={feedback.score >= 70 ? 'success' : feedback.score >= 40 ? 'warning' : 'danger'}
            />
          </View>

          <View style={styles.correctedBox}>
            <AppText variant="tiny" color={theme.colors.textSoft}>
              SUGGESTED VERSION
            </AppText>
            <AppText variant="bodyStrong">{feedback.corrected || '—'}</AppText>
          </View>

          {feedback.issues.length > 0 ? (
            <View style={styles.issues}>
              <AppText variant="smallStrong">Points to review</AppText>
              {feedback.issues.map((issue) => (
                <View key={`${issue.tag}-${issue.title}`} style={styles.issue}>
                  <View
                    style={[
                      styles.issueDot,
                      {
                        backgroundColor:
                          issue.severity === 'high'
                            ? theme.colors.danger
                            : issue.severity === 'medium'
                              ? theme.colors.warning
                              : theme.colors.textSoft,
                      },
                    ]}
                  />
                  <View style={styles.issueText}>
                    <AppText variant="smallStrong">{issue.title}</AppText>
                    <AppText variant="small" color={theme.colors.textMuted}>
                      {issue.detail}
                    </AppText>
                  </View>
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.positiveRow}>
              <Ionicons name="checkmark-circle-outline" size={19} color={theme.colors.success} />
              <AppText variant="small" color={theme.colors.textMuted} style={styles.issueText}>
                No issues were found by these limited checks. Read your sentence once more for meaning and tone.
              </AppText>
            </View>
          )}

          {feedback.positives.length > 0 ? (
            <View style={styles.positives}>
              {feedback.positives.map((positive) => (
                <View key={positive} style={styles.positiveRow}>
                  <Ionicons name="checkmark" size={15} color={theme.colors.success} />
                  <AppText variant="small" color={theme.colors.textMuted} style={styles.issueText}>
                    {positive}
                  </AppText>
                </View>
              ))}
            </View>
          ) : null}

          <AppText variant="tiny" color={theme.colors.textSoft}>
            {feedback.disclaimer}
          </AppText>
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 30 },
  wordPicker: { gap: 8, marginBottom: 12 },
  pickerLabel: { marginLeft: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  wordCard: { gap: 7 },
  wordHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  wordText: { flex: 1, gap: 2 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 3, height: 3, borderRadius: 2 },
  speakButton: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  examplesCard: { marginTop: 10, gap: 9 },
  example: { gap: 2 },
  exampleHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  promptRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', marginTop: 18, marginBottom: 8 },
  promptText: { flex: 1 },
  checkRow: { flexDirection: 'row', gap: 9, marginTop: 12 },
  flex: { flex: 1 },
  disclaimer: { marginTop: 8, paddingHorizontal: 2 },
  feedback: { marginTop: 16, gap: 12, borderWidth: 1 },
  feedbackHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  correctedBox: {
    gap: 3,
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(120,134,153,0.08)',
  },
  issues: { gap: 9 },
  issue: { flexDirection: 'row', gap: 9, alignItems: 'flex-start' },
  issueDot: { width: 7, height: 7, borderRadius: 4, marginTop: 6 },
  issueText: { flex: 1 },
  positiveRow: { flexDirection: 'row', gap: 7, alignItems: 'flex-start' },
  positives: { gap: 5 },
});
