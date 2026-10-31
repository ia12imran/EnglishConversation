import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { useNavigation } from '../navigation/NavigationContext';
import { useAsync } from '../hooks/useAsync';
import {
  createWord,
  emptyVocabularyInput,
  getWord,
  updateWord,
} from '../db/vocabularyRepo';
import { speakEnglish } from '../services/tts';
import {
  CATEGORY_LABELS,
  PART_OF_SPEECH_OPTIONS,
  STARTER_CATEGORIES,
} from '../constants';
import type { VocabularyInput, VocabularyWord } from '../types';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { TextField } from '../components/TextField';
import { EmptyState } from '../components/EmptyState';

function splitLines(value: string): string[] {
  return value
    .split(/\n|;/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function EditWordScreen({ wordId, prefillWord }: { wordId?: number; prefillWord?: string }) {
  const theme = useTheme();
  const navigation = useNavigation();
  const state = useAsync<VocabularyWord | null>(
    () => (wordId ? getWord(wordId) : Promise.resolve(null)),
    [wordId],
  );
  const [input, setInput] = useState<VocabularyInput>(() =>
    emptyVocabularyInput(prefillWord ? { word: prefillWord } : {}),
  );
  const [collocationsText, setCollocationsText] = useState('');
  const [mistakesText, setMistakesText] = useState('');
  const [customCategory, setCustomCategory] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(!wordId);
  const [wordError, setWordError] = useState<string | null>(null);

  useEffect(() => {
    if (!wordId || loaded) return;
    if (state.data) {
      const word = state.data;
      setInput({
        word: word.word,
        hindiMeaning: word.hindiMeaning ?? '',
        definition: word.definition ?? '',
        partOfSpeech: word.partOfSpeech ?? '',
        category: word.category,
        formalityNote: word.formalityNote ?? '',
        collocations: word.collocations,
        commonMistakes: word.commonMistakes,
        notes: word.notes ?? '',
      });
      setCollocationsText(word.collocations.join('\n'));
      setMistakesText(word.commonMistakes.join('\n'));
      setCustomCategory(!CATEGORY_LABELS[word.category] && !STARTER_CATEGORIES.includes(word.category as (typeof STARTER_CATEGORIES)[number]));
      setLoaded(true);
    } else if (!state.loading) {
      setLoaded(true);
    }
  }, [wordId, state.data, state.loading, loaded]);

  const categoryOptions = useMemo(
    () => [
      ...STARTER_CATEGORIES.map((category) => ({ key: category, label: CATEGORY_LABELS[category] ?? category })),
      ...(input.category && !STARTER_CATEGORIES.includes(input.category as (typeof STARTER_CATEGORIES)[number])
        ? [{ key: input.category, label: input.category.replace(/-/g, ' ') }]
        : []),
    ],
    [input.category],
  );

  const update = <K extends keyof VocabularyInput>(key: K, value: VocabularyInput[K]) => {
    setInput((current) => ({ ...current, [key]: value }));
  };

  const save = async () => {
    setWordError(null);
    if (!input.word.trim()) {
      setWordError('Enter the English word.');
      return;
    }
    setSaving(true);
    try {
      const payload: VocabularyInput = {
        ...input,
        collocations: splitLines(collocationsText),
        commonMistakes: splitLines(mistakesText),
      };
      if (wordId) {
        await updateWord(wordId, payload);
        navigation.pop();
      } else {
        const id = await createWord(payload, 'user');
        navigation.replace({ name: 'wordDetail', wordId: id });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not save this word.';
      if (/already in your vocabulary/i.test(message)) {
        setWordError(message);
      } else {
        Alert.alert('Could not save', message);
      }
    } finally {
      setSaving(false);
    }
  };

  if (wordId && state.loading && !loaded) {
    return (
      <Screen title="Edit word" back scroll={false}>
        <View style={styles.center}>
          <ActivityIndicator color={theme.colors.primary} />
          <AppText variant="small" color={theme.colors.textMuted}>
            Loading word…
          </AppText>
        </View>
      </Screen>
    );
  }

  if (wordId && loaded && !state.data) {
    return (
      <Screen title="Edit word" back>
        <Card>
          <EmptyState
            icon="alert-circle-outline"
            title="Word not found"
            message={state.error ?? 'It may have been deleted.'}
            actionLabel="Go back"
            onAction={navigation.pop}
          />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen
      title={wordId ? 'Edit word' : 'Add a word'}
      back
      subtitle={wordId ? 'Changes apply to every practice mode.' : 'Only add meanings you actually know.'}
    >
      <Card style={styles.intro}>
        <AppText variant="small" color={theme.colors.textMuted}>
          The app never invents a Hindi meaning. If you import a word without one, it stays empty until you add
          it here.
        </AppText>
      </Card>

      <View style={styles.form}>
        <TextField
          label="English word or phrase"
          required
          value={input.word}
          onChangeText={(value) => {
            update('word', value);
            setWordError(null);
          }}
          placeholder="e.g. escalate"
          autoCapitalize="none"
          autoCorrect={false}
          error={wordError}
          hint="Duplicates are detected regardless of capital letters, spaces, or hyphens."
        />

        {input.word.trim() ? (
          <Button
            label={`Hear “${input.word.trim()}”`}
            variant="ghost"
            icon="volume-medium-outline"
            onPress={() => speakEnglish(input.word, 0.85)}
          />
        ) : null}

        <TextField
          label="Hindi meaning"
          value={input.hindiMeaning}
          onChangeText={(value) => update('hindiMeaning', value)}
          placeholder="e.g. किसी विषय को ऊपर तक उठाना"
          hint="Keep the user's Hindi exactly as provided. Leave blank if unknown."
        />

        <TextField
          label="Simple English definition"
          value={input.definition}
          onChangeText={(value) => update('definition', value)}
          placeholder="e.g. To raise an issue to someone with more authority."
          multiline
          minHeight={88}
        />

        <View style={styles.group}>
          <AppText variant="smallStrong" style={styles.label}>
            Part of speech
          </AppText>
          <View style={styles.chips}>
            {PART_OF_SPEECH_OPTIONS.map((option) => (
              <Chip
                key={option}
                label={option}
                selected={input.partOfSpeech === option}
                onPress={() => update('partOfSpeech', input.partOfSpeech === option ? '' : option)}
              />
            ))}
          </View>
        </View>

        <View style={styles.group}>
          <AppText variant="smallStrong" style={styles.label}>
            Category
          </AppText>
          <View style={styles.chips}>
            {categoryOptions.map((option) => (
              <Chip
                key={option.key}
                label={option.label}
                selected={!customCategory && input.category === option.key}
                onPress={() => {
                  setCustomCategory(false);
                  update('category', option.key);
                }}
              />
            ))}
            <Chip
              label="Custom"
              selected={customCategory}
              onPress={() => setCustomCategory(true)}
            />
          </View>
          {customCategory ? (
            <TextField
              value={input.category}
              onChangeText={(value) => update('category', value)}
              placeholder="e.g. client-calls"
              autoCapitalize="none"
              hint="Use lowercase words separated by hyphens."
            />
          ) : null}
        </View>

        <TextField
          label="Tone / formality note"
          value={input.formalityNote}
          onChangeText={(value) => update('formalityNote', value)}
          placeholder="e.g. Neutral in meetings; slightly formal in chat."
          multiline
          minHeight={80}
        />

        <TextField
          label="Collocations"
          value={collocationsText}
          onChangeText={setCollocationsText}
          placeholder={'escalate an issue\nescalate to the manager\nescalate immediately'}
          multiline
          minHeight={104}
          hint="One natural word combination per line."
        />

        <TextField
          label="Common mistakes"
          value={mistakesText}
          onChangeText={setMistakesText}
          placeholder={'Do not say “escalate the issue to up”.\nUse “escalate the issue to the manager”.'}
          multiline
          minHeight={104}
          hint="One note per line. Use ; only if you need to separate short notes on one line."
        />

        <TextField
          label="Your notes"
          value={input.notes}
          onChangeText={(value) => update('notes', value)}
          placeholder="Anything that helps you remember this word."
          multiline
          minHeight={88}
        />
      </View>

      <View style={styles.actions}>
        <Button
          label={wordId ? 'Save changes' : 'Add word'}
          icon="checkmark"
          onPress={save}
          loading={saving}
          style={styles.flex}
        />
        <Button label="Cancel" variant="secondary" onPress={navigation.pop} style={styles.flex} />
      </View>

      {wordId ? (
        <AppText variant="tiny" color={theme.colors.textSoft} style={styles.footer}>
          Deleting words is available from the word detail page. Editing an imported word keeps its import
          source but updates the text you change.
        </AppText>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  intro: { marginBottom: 14 },
  form: { gap: 15 },
  group: { gap: 8 },
  label: { marginLeft: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 20 },
  flex: { flex: 1 },
  footer: { marginTop: 16, paddingHorizontal: 4 },
});
