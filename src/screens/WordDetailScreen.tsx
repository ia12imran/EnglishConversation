import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { useAppSettings } from '../state/AppProvider';
import { useNavigation } from '../navigation/NavigationContext';
import { useAsync } from '../hooks/useAsync';
import {
  deleteExample,
  deleteWord,
  getWord,
  toggleFavorite,
} from '../db/vocabularyRepo';
import { markWordStudied } from '../db/progressRepo';
import { getCollectionsForWord } from '../db/contentRepo';
import { speakEnglish } from '../services/tts';
import { relativeDayLabel, formatDateTime } from '../lib/dates';
import { categoryLabel, CONTEXT_LABELS } from '../constants';
import type { Collection, VocabularyWord } from '../types';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { ProgressBar } from '../components/ProgressBar';
import { EmptyState } from '../components/EmptyState';

const SOURCE_LABELS: Record<string, string> = {
  curated: 'Curated starter word',
  imported: 'Imported word',
  user: 'Added by you',
  ai: 'AI-assisted content',
};

export function WordDetailScreen({ wordId }: { wordId: number }) {
  const theme = useTheme();
  const { settings } = useAppSettings();
  const navigation = useNavigation();
  const state = useAsync<{ word: VocabularyWord | null; collections: Collection[] }>(async () => {
    const [word, collections] = await Promise.all([getWord(wordId), getCollectionsForWord(wordId)]);
    return { word, collections };
  }, [wordId]);
  const [busy, setBusy] = useState<string | null>(null);

  const word = state.data?.word ?? null;

  const run = async (key: string, action: () => Promise<void>, successMessage?: string) => {
    setBusy(key);
    try {
      await action();
      state.reload();
      if (successMessage) Alert.alert('Saved', successMessage);
    } catch (error) {
      Alert.alert('Something went wrong', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setBusy(null);
    }
  };

  const confirmDeleteWord = () => {
    if (!word) return;
    Alert.alert(
      `Delete “${word.word}”?`,
      'This removes the word, its examples, and its learning progress. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () =>
            run('delete', async () => {
              await deleteWord(word.id);
              navigation.pop();
            }),
        },
      ],
    );
  };

  const confirmDeleteExample = (exampleId: number) => {
    Alert.alert('Delete this example?', 'The word and your progress stay in place.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () =>
          run(`example-${exampleId}`, async () => {
            await deleteExample(exampleId);
          }),
      },
    ]);
  };

  if (state.loading) {
    return (
      <Screen title="Word details" back scroll={false}>
        <View style={styles.center}>
          <ActivityIndicator color={theme.colors.primary} />
        </View>
      </Screen>
    );
  }

  if (!word) {
    return (
      <Screen title="Word details" back>
        <Card>
          <EmptyState
            icon="alert-circle-outline"
            title="Word not found"
            message={state.error ?? 'This word may have been deleted from the vocabulary list.'}
            actionLabel="Back to words"
            onAction={navigation.pop}
          />
        </Card>
      </Screen>
    );
  }

  const progress = word.progress;

  return (
    <Screen
      title={word.word}
      back
      subtitle={`${word.partOfSpeech ?? 'word'} · ${categoryLabel(word.category)}`}
      right={
        <Pressable
          onPress={() =>
            run('favorite', () => toggleFavorite(word.id, !word.isFavorite))
          }
          accessibilityRole="button"
          accessibilityLabel={word.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          style={({ pressed }) => [
            styles.favorite,
            { backgroundColor: theme.colors.accentSoft, opacity: pressed ? 0.7 : 1 },
          ]}
        >
          <Ionicons
            name={word.isFavorite ? 'star' : 'star-outline'}
            size={21}
            color={theme.colors.accent}
          />
        </Pressable>
      }
    >
      <Card style={styles.wordCard}>
        <View style={styles.wordRow}>
          <AppText variant="display" style={styles.word}>
            {word.word}
          </AppText>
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
        <View style={styles.badges}>
          <Badge label={SOURCE_LABELS[word.contentSource] ?? word.contentSource} tone="neutral" />
          <Badge
            label={word.progress.state === 'mastered' ? 'Mastered' : word.progress.reviewCount === 0 ? 'New' : 'Learning'}
            tone={word.progress.state === 'mastered' ? 'success' : 'primary'}
          />
        </View>
        {settings.showHindi ? (
          word.hindiMeaning ? (
            <AppText variant="hindi" color={theme.colors.hindi} style={styles.hindi}>
              {word.hindiMeaning}
            </AppText>
          ) : (
            <Pressable
              onPress={() => navigation.push({ name: 'editWord', wordId: word.id })}
              style={({ pressed }) => [styles.missingBox, { opacity: pressed ? 0.7 : 1 }]}
            >
              <Ionicons name="alert-circle-outline" size={17} color={theme.colors.warning} />
              <AppText variant="small" color={theme.colors.warning} style={styles.flex}>
                No Hindi meaning saved. Tap to add one — the app will not invent it.
              </AppText>
            </Pressable>
          )
        ) : null}
        {word.definition ? <AppText variant="body">{word.definition}</AppText> : null}
        {word.formalityNote ? (
          <View style={styles.toneBox}>
            <Ionicons name="chatbubble-ellipses-outline" size={16} color={theme.colors.textSoft} />
            <AppText variant="small" color={theme.colors.textMuted} style={styles.flex}>
              {word.formalityNote}
            </AppText>
          </View>
        ) : null}
      </Card>

      <Card style={styles.progressCard}>
        <View style={styles.progressHeader}>
          <AppText variant="smallStrong">Learning progress estimate</AppText>
          <AppText variant="smallStrong" color={theme.colors.primary}>
            {Math.round(progress.masteryScore)}%
          </AppText>
        </View>
        <ProgressBar value={progress.masteryScore / 100} height={7} />
        <View style={styles.progressStats}>
          <View style={styles.stat}>
            <AppText variant="smallStrong">{progress.reviewCount}</AppText>
            <AppText variant="tiny" color={theme.colors.textSoft}>
              Assessments
            </AppText>
          </View>
          <View style={styles.stat}>
            <AppText variant="smallStrong" color={theme.colors.success}>
              {progress.correctCount}
            </AppText>
            <AppText variant="tiny" color={theme.colors.textSoft}>
              Correct
            </AppText>
          </View>
          <View style={styles.stat}>
            <AppText variant="smallStrong" color={theme.colors.danger}>
              {progress.incorrectCount}
            </AppText>
            <AppText variant="tiny" color={theme.colors.textSoft}>
              Incorrect
            </AppText>
          </View>
          <View style={styles.stat}>
            <AppText variant="smallStrong">{relativeDayLabel(progress.dueAt)}</AppText>
            <AppText variant="tiny" color={theme.colors.textSoft}>
              Next review
            </AppText>
          </View>
        </View>
        <AppText variant="tiny" color={theme.colors.textSoft}>
          Last assessed: {formatDateTime(progress.lastReviewedAt)}. Opening this page does not add mastery.
        </AppText>
      </Card>

      <View style={styles.primaryActions}>
        <Button
          label="Practise"
          icon="pencil-outline"
          onPress={() => navigation.push({ name: 'writeSentence', wordId: word.id })}
          style={styles.flex}
        />
        <Button
          label="Mark studied"
          variant="secondary"
          icon="book-outline"
          loading={busy === 'studied'}
          onPress={() => run('studied', () => markWordStudied(word.id), 'This word is now in your revision schedule.')}
          style={styles.flex}
        />
      </View>
      <View style={styles.secondaryActions}>
        <Button
          label="Translate"
          variant="secondary"
          icon="language-outline"
          onPress={() => navigation.push({ name: 'translate', direction: 'hi-en', wordId: word.id })}
          style={styles.flex}
        />
        <Button
          label="AI examples"
          variant="secondary"
          icon="sparkles-outline"
          onPress={() => navigation.push({ name: 'aiExamples', wordId: word.id })}
          style={styles.flex}
        />
        <Button
          label="Edit"
          variant="secondary"
          icon="create-outline"
          onPress={() => navigation.push({ name: 'editWord', wordId: word.id })}
          style={styles.flex}
        />
      </View>

      <View style={styles.sectionHeader}>
        <AppText variant="subheading">Examples</AppText>
        <Button
          label="Add"
          size="md"
          variant="ghost"
          icon="add"
          onPress={() => navigation.push({ name: 'exampleForm', wordId: word.id })}
        />
      </View>
      {word.examples.length === 0 ? (
        <Card>
          <EmptyState
            icon="chatbox-ellipses-outline"
            title="No examples yet"
            message="Add a real office sentence so quizzes and speaking practice can use this word."
            actionLabel="Add an example"
            onAction={() => navigation.push({ name: 'exampleForm', wordId: word.id })}
          />
        </Card>
      ) : (
        word.examples.map((example) => (
          <Card key={example.id} style={styles.exampleCard}>
            <View style={styles.exampleHeader}>
              <Badge label={CONTEXT_LABELS[example.context] ?? example.context} tone="primary" />
              <View style={styles.exampleActions}>
                <Pressable
                  onPress={() => speakEnglish(example.english, settings.ttsRate)}
                  accessibilityRole="button"
                  accessibilityLabel="Hear this example"
                  hitSlop={7}
                >
                  <Ionicons name="volume-medium-outline" size={19} color={theme.colors.textSoft} />
                </Pressable>
                <Pressable
                  onPress={() =>
                    navigation.push({
                      name: 'exampleForm',
                      wordId: word.id,
                      exampleId: example.id,
                      context: example.context,
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel="Edit example"
                  hitSlop={7}
                >
                  <Ionicons name="create-outline" size={19} color={theme.colors.textSoft} />
                </Pressable>
                <Pressable
                  onPress={() => confirmDeleteExample(example.id)}
                  accessibilityRole="button"
                  accessibilityLabel="Delete example"
                  hitSlop={7}
                >
                  <Ionicons name="trash-outline" size={19} color={theme.colors.danger} />
                </Pressable>
              </View>
            </View>
            <AppText variant="bodyStrong">{example.english}</AppText>
            {settings.showHindi && example.hindi ? (
              <AppText variant="small" color={theme.colors.textMuted}>
                {example.hindi}
              </AppText>
            ) : null}
            <AppText variant="tiny" color={theme.colors.textSoft}>
              Source: {example.source}
            </AppText>
          </Card>
        ))
      )}

      {word.collocations.length > 0 ? (
        <>
          <AppText variant="subheading" style={styles.sectionTitle}>
            Natural combinations
          </AppText>
          <Card style={styles.listCard}>
            {word.collocations.map((collocation) => (
              <View key={collocation} style={styles.listRow}>
                <Ionicons name="link-outline" size={16} color={theme.colors.primary} />
                <AppText variant="small" style={styles.flex}>
                  {collocation}
                </AppText>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      {word.commonMistakes.length > 0 ? (
        <>
          <AppText variant="subheading" style={styles.sectionTitle}>
            Common mistakes
          </AppText>
          <Card style={styles.listCard}>
            {word.commonMistakes.map((mistake) => (
              <View key={mistake} style={styles.listRow}>
                <Ionicons name="alert-circle-outline" size={16} color={theme.colors.warning} />
                <AppText variant="small" color={theme.colors.textMuted} style={styles.flex}>
                  {mistake}
                </AppText>
              </View>
            ))}
          </Card>
        </>
      ) : null}

      {word.notes ? (
        <>
          <AppText variant="subheading" style={styles.sectionTitle}>
            Your notes
          </AppText>
          <Card>
            <AppText variant="small" color={theme.colors.textMuted}>
              {word.notes}
            </AppText>
          </Card>
        </>
      ) : null}

      <AppText variant="subheading" style={styles.sectionTitle}>
        Collections
      </AppText>
      <Card style={styles.collectionCard}>
        {state.data?.collections.length ? (
          state.data.collections.map((collection) => (
            <Pressable
              key={collection.id}
              onPress={() =>
                navigation.push({
                  name: 'collectionDetail',
                  collectionId: collection.id,
                  collectionName: collection.name,
                })
              }
              style={({ pressed }) => [
                styles.collectionRow,
                { borderColor: theme.colors.border, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Ionicons name="albums-outline" size={17} color={theme.colors.primary} />
              <AppText variant="small" style={styles.flex}>
                {collection.name}
              </AppText>
              <AppText variant="tiny" color={theme.colors.textSoft}>
                {collection.wordCount} words
              </AppText>
            </Pressable>
          ))
        ) : (
          <AppText variant="small" color={theme.colors.textMuted}>
            This word is not in a collection yet.
          </AppText>
        )}
        <Button
          label="Add to a collection"
          variant="secondary"
          icon="add-circle-outline"
          onPress={() => navigation.push({ name: 'collections', wordId: word.id })}
        />
      </Card>

      <Pressable
        onPress={confirmDeleteWord}
        accessibilityRole="button"
        accessibilityLabel={`Delete ${word.word}`}
        style={({ pressed }) => [
          styles.deleteRow,
          { borderColor: theme.colors.danger, opacity: pressed ? 0.7 : 1 },
        ]}
      >
        <Ionicons name="trash-outline" size={18} color={theme.colors.danger} />
        <AppText variant="smallStrong" color={theme.colors.danger}>
          Delete this word
        </AppText>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  favorite: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  wordCard: { gap: 9 },
  wordRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  word: { flex: 1, fontSize: 34, lineHeight: 40 },
  speakButton: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  hindi: { fontSize: 19, lineHeight: 28 },
  missingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(194,103,10,0.08)',
  },
  toneBox: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', paddingTop: 2 },
  progressCard: { marginTop: 12, gap: 8 },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  progressStats: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginTop: 2 },
  stat: { flex: 1, gap: 1 },
  primaryActions: { flexDirection: 'row', gap: 9, marginTop: 14 },
  secondaryActions: { flexDirection: 'row', gap: 8, marginTop: 9 },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 24,
    marginBottom: 8,
  },
  sectionTitle: { marginTop: 24, marginBottom: 8 },
  exampleCard: { marginBottom: 9, gap: 5 },
  exampleHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  exampleActions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  listCard: { gap: 9 },
  listRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  collectionCard: { gap: 9 },
  collectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  deleteRow: {
    marginTop: 30,
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
