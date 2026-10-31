import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { useAppSettings } from '../state/AppProvider';
import { useNavigation } from '../navigation/NavigationContext';
import { useAsync } from '../hooks/useAsync';
import { getWordsByIds } from '../db/vocabularyRepo';
import { markWordStudied } from '../db/progressRepo';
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

export function LearnSessionScreen({
  wordIds,
  title,
  mode,
}: {
  wordIds: number[];
  title: string;
  mode: 'new' | 'custom';
}) {
  const theme = useTheme();
  const { settings } = useAppSettings();
  const navigation = useNavigation();
  const state = useAsync<VocabularyWord[]>(() => getWordsByIds(wordIds), [wordIds.join(',')]);
  const [index, setIndex] = useState(0);
  const [studied, setStudied] = useState(0);
  const [finished, setFinished] = useState(false);
  const [busy, setBusy] = useState(false);

  const words = state.data ?? [];
  const word = words[index];

  const next = async (mark: boolean) => {
    if (!word || busy) return;
    if (mark) {
      setBusy(true);
      try {
        await markWordStudied(word.id);
        setStudied((value) => value + 1);
      } catch (error) {
        Alert.alert('Could not save progress', error instanceof Error ? error.message : 'Try again.');
        setBusy(false);
        return;
      }
      setBusy(false);
    }
    if (index + 1 >= words.length) {
      setFinished(true);
    } else {
      setIndex((value) => value + 1);
    }
  };

  if (state.loading) {
    return (
      <Screen title={title} back scroll={false}>
        <View style={styles.center}>
          <ActivityIndicator color={theme.colors.primary} />
          <AppText variant="small" color={theme.colors.textMuted}>
            Preparing your session…
          </AppText>
        </View>
      </Screen>
    );
  }

  if (words.length === 0) {
    return (
      <Screen title={title} back>
        <Card>
          <EmptyState
            icon="library-outline"
            title="No words in this session"
            message="The words may have been deleted. Go back and choose another plan."
            actionLabel="Go back"
            onAction={navigation.pop}
          />
        </Card>
      </Screen>
    );
  }

  if (finished || !word) {
    const ratio = words.length === 0 ? 0 : Math.round((studied / words.length) * 100);
    return (
      <Screen title="Session complete" back onBack={navigation.pop}>
        <Card style={styles.doneCard}>
          <View style={[styles.doneIcon, { backgroundColor: theme.colors.successSoft }]}>
            <Ionicons name="checkmark-done" size={32} color={theme.colors.success} />
          </View>
          <AppText variant="title">
            {studied} of {words.length} marked studied
          </AppText>
          <ProgressBar value={ratio / 100} height={7} style={styles.doneBar} />
          <AppText variant="small" color={theme.colors.textMuted} align="center">
            Marking a word studied schedules its first revision but does not award mastery. Quiz, sentence,
            translation, and revision results do that.
          </AppText>
        </Card>
        <View style={styles.actions}>
          <Button label="Practise this vocabulary" icon="create-outline" onPress={() => navigation.switchTab('practice')} style={styles.flex} />
          <Button label="Done" variant="secondary" onPress={navigation.pop} style={styles.flex} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen
      title={title}
      back
      subtitle={`${mode === 'new' ? 'New words' : 'Custom collection'} · ${index + 1} of ${words.length}`}
      right={
        <Badge
          label={word.contentSource === 'curated' ? 'Curated' : word.contentSource}
          tone={word.contentSource === 'curated' ? 'primary' : 'neutral'}
        />
      }
    >
      <ProgressBar value={index / words.length} height={6} />

      <Card style={styles.wordCard}>
        <View style={styles.wordHeader}>
          <View style={styles.flex}>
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
            <Ionicons name="volume-high" size={23} color={theme.colors.primary} />
          </Pressable>
        </View>

        {settings.showHindi ? (
          word.hindiMeaning ? (
            <AppText variant="hindi" color={theme.colors.hindi} style={styles.hindi}>
              {word.hindiMeaning}
            </AppText>
          ) : (
            <AppText variant="small" color={theme.colors.warning}>
              No Hindi meaning saved for this word.
            </AppText>
          )
        ) : null}
        {word.definition ? <AppText variant="body">{word.definition}</AppText> : null}
        {word.formalityNote ? (
          <AppText variant="small" color={theme.colors.textMuted}>
            Tone: {word.formalityNote}
          </AppText>
        ) : null}
      </Card>

      {word.examples.length > 0 ? (
        <Card style={styles.examplesCard}>
          <AppText variant="smallStrong">See it at work</AppText>
          {word.examples.slice(0, 3).map((example) => (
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

      {word.collocations.length > 0 ? (
        <Card style={styles.listCard}>
          <AppText variant="smallStrong">Natural combinations</AppText>
          <AppText variant="small" color={theme.colors.textMuted}>
            {word.collocations.join(' · ')}
          </AppText>
        </Card>
      ) : null}

      {word.commonMistakes.length > 0 ? (
        <Card style={styles.listCard}>
          <AppText variant="smallStrong">Watch out</AppText>
          {word.commonMistakes.map((mistake) => (
            <AppText key={mistake} variant="small" color={theme.colors.textMuted}>
              • {mistake}
            </AppText>
          ))}
        </Card>
      ) : null}

      <View style={styles.actions}>
        <Button
          label="Learned, next"
          icon="checkmark"
          onPress={() => next(true)}
          loading={busy}
          style={styles.flex}
        />
        <Button label="Skip" variant="secondary" onPress={() => next(false)} disabled={busy} style={styles.flex} />
      </View>
      <AppText variant="tiny" color={theme.colors.textSoft} align="center" style={styles.footer}>
        “Learned, next” only schedules the first revision. Mastery comes from assessed practice.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  flex: { flex: 1 },
  wordCard: { marginTop: 16, gap: 9, padding: 18 },
  wordHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  word: { fontSize: 34, lineHeight: 40 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },
  dot: { width: 3, height: 3, borderRadius: 2 },
  speakButton: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  hindi: { fontSize: 19, lineHeight: 28 },
  examplesCard: { marginTop: 12, gap: 9 },
  example: { gap: 2 },
  exampleHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  listCard: { marginTop: 12, gap: 4 },
  actions: { flexDirection: 'row', gap: 9, marginTop: 18 },
  footer: { marginTop: 10, paddingHorizontal: 8 },
  doneCard: { alignItems: 'center', gap: 9, paddingVertical: 30 },
  doneIcon: { width: 64, height: 64, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  doneBar: { marginTop: 8, width: '100%' },
});
