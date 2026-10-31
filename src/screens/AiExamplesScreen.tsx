import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { useAppSettings } from '../state/AppProvider';
import { useNavigation } from '../navigation/NavigationContext';
import { useAsync } from '../hooks/useAsync';
import { addExample, getWord, updateWord } from '../db/vocabularyRepo';
import { generateExamples, AiUnavailableError } from '../services/ai';
import { CONTEXT_LABELS } from '../constants';
import type { AiExampleDraft, ExampleContext, VocabularyWord } from '../types';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { Badge } from '../components/Badge';
import { TextField } from '../components/TextField';
import { EmptyState } from '../components/EmptyState';

const CONTEXTS: ExampleContext[] = ['daily', 'qa', 'meeting', 'email'];

export function AiExamplesScreen({ wordId }: { wordId: number }) {
  const theme = useTheme();
  const { settings } = useAppSettings();
  const navigation = useNavigation();
  const state = useAsync<VocabularyWord | null>(() => getWord(wordId), [wordId]);
  const [draft, setDraft] = useState<AiExampleDraft | null>(null);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);

  const word = state.data;
  const aiReady = settings.aiEnabled && Boolean(settings.aiBackendUrl);

  const generate = async () => {
    if (!word) return;
    setGenerating(true);
    try {
      const next = await generateExamples({
        wordId: word.id,
        word: word.word,
        hindi: word.hindiMeaning ?? '',
        category: word.category,
      });
      setDraft(next);
    } catch (error) {
      Alert.alert(
        'Could not generate examples',
        error instanceof AiUnavailableError
          ? error.message
          : error instanceof Error
            ? error.message
            : 'Try again later.',
      );
    } finally {
      setGenerating(false);
    }
  };

  const apply = async () => {
    if (!word || !draft) return;
    setSaving(true);
    try {
      const collocations = Array.from(
        new Set([...word.collocations, ...draft.collocations.map((item) => item.trim()).filter(Boolean)]),
      );
      const commonMistakes = Array.from(
        new Set([...word.commonMistakes, ...draft.commonMistakes.map((item) => item.trim()).filter(Boolean)]),
      );

      await updateWord(word.id, {
        word: word.word,
        // Never overwrite content the learner or the curated pack already has.
        hindiMeaning: word.hindiMeaning ?? '',
        definition: word.definition?.trim() ? word.definition : draft.definition.trim(),
        partOfSpeech: word.partOfSpeech?.trim() ? word.partOfSpeech : draft.partOfSpeech.trim(),
        category: word.category,
        formalityNote: word.formalityNote?.trim() ? word.formalityNote : draft.formalityNote.trim(),
        collocations,
        commonMistakes,
        notes: word.notes ?? '',
      });

      const existing = new Set(word.examples.map((example) => example.english.toLowerCase().trim()));
      let added = 0;
      let skipped = 0;
      for (const example of draft.examples) {
        const english = example.english.trim();
        if (!english) continue;
        if (existing.has(english.toLowerCase())) {
          skipped += 1;
          continue;
        }
        try {
          await addExample(
            word.id,
            { context: example.context, english, hindi: example.hindi.trim() },
            'ai',
          );
          existing.add(english.toLowerCase());
          added += 1;
        } catch {
          skipped += 1;
        }
      }

      Alert.alert(
        'AI content added',
        `${added} example${added === 1 ? '' : 's'} added${skipped ? `; ${skipped} duplicate or empty example skipped` : ''}. Existing meanings, definitions, and examples were not replaced. Review everything before relying on it.`,
      );
      navigation.pop();
    } catch (error) {
      Alert.alert('Could not save this content', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setSaving(false);
    }
  };

  if (state.loading) {
    return (
      <Screen title="AI examples" back scroll={false}>
        <View style={styles.center}>
          <ActivityIndicator color={theme.colors.primary} />
        </View>
      </Screen>
    );
  }

  if (!word) {
    return (
      <Screen title="AI examples" back>
        <Card>
          <EmptyState
            icon="alert-circle-outline"
            title="Word not found"
            message={state.error ?? 'This word may have been deleted.'}
            actionLabel="Go back"
            onAction={navigation.pop}
          />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen title="AI examples" back subtitle={word.word}>
      <Card
        style={[
          styles.notice,
          {
            backgroundColor: aiReady ? theme.colors.primarySoft : theme.colors.warningSoft,
            borderColor: aiReady ? theme.colors.primary : theme.colors.warning,
          },
        ]}
      >
        <View style={styles.noticeRow}>
          <Ionicons
            name={aiReady ? 'sparkles-outline' : 'information-circle-outline'}
            size={20}
            color={aiReady ? theme.colors.primary : theme.colors.warning}
          />
          <AppText variant="smallStrong" style={styles.flex}>
            {aiReady ? 'Optional AI assistance' : 'AI is not configured'}
          </AppText>
        </View>
        <AppText variant="small" color={theme.colors.textMuted}>
          {aiReady
            ? 'Generated content is a draft. Edit anything before saving. Existing definitions, meanings, collocations, and examples are never overwritten.'
            : 'AI content is optional. Enable it in Settings and connect your own secure backend. The word list, quizzes, and revision all work offline.'}
        </AppText>
        {!aiReady ? (
          <Button
            label="Open AI settings"
            variant="secondary"
            icon="settings-outline"
            onPress={() => navigation.switchTab('settings')}
          />
        ) : null}
      </Card>

      <Card style={styles.wordCard}>
        <View style={styles.wordHeader}>
          <View style={styles.flex}>
            <AppText variant="title">{word.word}</AppText>
            <AppText variant="hindi" color={theme.colors.hindi}>
              {word.hindiMeaning || 'No Hindi meaning saved'}
            </AppText>
          </View>
          <Badge label={`${word.examples.length} saved`} tone="neutral" />
        </View>
        <AppText variant="small" color={theme.colors.textMuted}>
          Current definition: {word.definition || 'empty'}
        </AppText>
      </Card>

      {!draft ? (
        <Button
          label={aiReady ? 'Generate draft content' : 'AI not configured'}
          icon="sparkles-outline"
          onPress={generate}
          loading={generating}
          disabled={!aiReady}
          style={styles.generate}
        />
      ) : (
        <>
          <Card style={styles.formCard}>
            <AppText variant="smallStrong">Draft fields</AppText>
            <AppText variant="tiny" color={theme.colors.textSoft}>
              These fields are only applied when the word does not already have a value. You can still edit the
              draft before saving.
            </AppText>
            <TextField
              label="Definition (only if empty)"
              value={draft.definition}
              onChangeText={(value) => setDraft({ ...draft, definition: value })}
              multiline
              minHeight={76}
            />
            <TextField
              label="Part of speech (only if empty)"
              value={draft.partOfSpeech}
              onChangeText={(value) => setDraft({ ...draft, partOfSpeech: value })}
              placeholder="noun, verb, phrase…"
            />
            <TextField
              label="Formality note (only if empty)"
              value={draft.formalityNote}
              onChangeText={(value) => setDraft({ ...draft, formalityNote: value })}
              multiline
              minHeight={76}
            />
            <TextField
              label="New collocations (one per line)"
              value={draft.collocations.join('\n')}
              onChangeText={(value) =>
                setDraft({ ...draft, collocations: value.split('\n').map((item) => item.trim()) })
              }
              multiline
              minHeight={76}
              hint="New phrases are appended and duplicates are removed."
            />
            <TextField
              label="New common mistakes (one per line)"
              value={draft.commonMistakes.join('\n')}
              onChangeText={(value) =>
                setDraft({ ...draft, commonMistakes: value.split('\n').map((item) => item.trim()) })
              }
              multiline
              minHeight={76}
            />
          </Card>

          <AppText variant="subheading" style={styles.sectionTitle}>
            Draft examples
          </AppText>
          {draft.examples.map((example, index) => (
            <Card key={`${example.context}-${index}`} style={styles.exampleCard}>
              <View style={styles.exampleHeader}>
                <AppText variant="tiny" color={theme.colors.textSoft}>
                  EXAMPLE {index + 1}
                </AppText>
                <Pressable
                  onPress={() =>
                    setDraft({
                      ...draft,
                      examples: draft.examples.filter((_, itemIndex) => itemIndex !== index),
                    })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Remove example ${index + 1}`}
                  hitSlop={8}
                >
                  <Ionicons name="trash-outline" size={18} color={theme.colors.danger} />
                </Pressable>
              </View>
              <View style={styles.chips}>
                {CONTEXTS.map((context) => (
                  <Chip
                    key={context}
                    label={CONTEXT_LABELS[context] ?? context}
                    selected={example.context === context}
                    onPress={() =>
                      setDraft({
                        ...draft,
                        examples: draft.examples.map((item, itemIndex) =>
                          itemIndex === index ? { ...item, context } : item,
                        ),
                      })
                    }
                  />
                ))}
              </View>
              <TextField
                label="English"
                value={example.english}
                onChangeText={(value) =>
                  setDraft({
                    ...draft,
                    examples: draft.examples.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, english: value } : item,
                    ),
                  })
                }
                multiline
                minHeight={76}
              />
              <TextField
                label="Hindi"
                value={example.hindi}
                onChangeText={(value) =>
                  setDraft({
                    ...draft,
                    examples: draft.examples.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, hindi: value } : item,
                    ),
                  })
                }
                multiline
                minHeight={68}
              />
            </Card>
          ))}

          <Card style={styles.disclaimer}>
            <AppText variant="small" color={theme.colors.textMuted}>
              AI output can be inaccurate, unnatural, or culturally off. Review every sentence and Hindi
              translation before using it. Generated examples are marked with source “ai”.
            </AppText>
          </Card>

          <View style={styles.actions}>
            <Button label="Save reviewed content" icon="checkmark" onPress={apply} loading={saving} style={styles.flex} />
            <Button label="Regenerate" variant="secondary" icon="refresh" onPress={generate} loading={generating} style={styles.flex} />
          </View>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
  notice: { gap: 9, borderWidth: 1, padding: 14 },
  noticeRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  wordCard: { marginTop: 12, gap: 7 },
  wordHeader: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  generate: { marginTop: 14 },
  formCard: { marginTop: 14, gap: 11 },
  sectionTitle: { marginTop: 22, marginBottom: 8 },
  exampleCard: { marginBottom: 10, gap: 9 },
  exampleHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  disclaimer: { marginTop: 4 },
  actions: { flexDirection: 'row', gap: 9, marginTop: 14 },
});
