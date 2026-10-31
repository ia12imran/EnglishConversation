import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { useNavigation } from '../navigation/NavigationContext';
import { useAsync } from '../hooks/useAsync';
import { addExample, getWord, updateExample } from '../db/vocabularyRepo';
import { speakEnglish } from '../services/tts';
import { CONTEXT_LABELS } from '../constants';
import type { ExampleContext, VocabularyWord } from '../types';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { TextField } from '../components/TextField';
import { EmptyState } from '../components/EmptyState';

const CONTEXTS: ExampleContext[] = ['daily', 'qa', 'meeting', 'email'];

export function ExampleFormScreen({
  wordId,
  exampleId,
  context,
}: {
  wordId: number;
  exampleId?: number;
  context?: ExampleContext;
}) {
  const theme = useTheme();
  const navigation = useNavigation();
  const state = useAsync<VocabularyWord | null>(() => getWord(wordId), [wordId]);
  const [selectedContext, setSelectedContext] = useState<ExampleContext>(context ?? 'daily');
  const [english, setEnglish] = useState('');
  const [hindi, setHindi] = useState('');
  const [loaded, setLoaded] = useState(!exampleId);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!exampleId || loaded || !state.data) return;
    const example = state.data.examples.find((entry) => entry.id === exampleId);
    if (example) {
      setSelectedContext(example.context);
      setEnglish(example.english);
      setHindi(example.hindi ?? '');
    }
    setLoaded(true);
  }, [exampleId, loaded, state.data]);

  const save = async () => {
    if (!english.trim()) {
      Alert.alert('English sentence needed', 'Write the office sentence that uses this word.');
      return;
    }
    setSaving(true);
    try {
      if (exampleId) {
        await updateExample(exampleId, {
          context: selectedContext,
          english: english.trim(),
          hindi: hindi.trim(),
        });
      } else {
        await addExample(wordId, {
          context: selectedContext,
          english: english.trim(),
          hindi: hindi.trim(),
        });
      }
      navigation.pop();
    } catch (error) {
      Alert.alert('Could not save the example', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setSaving(false);
    }
  };

  if (state.loading) {
    return (
      <Screen title={exampleId ? 'Edit example' : 'Add example'} back scroll={false}>
        <View style={styles.center}>
          <ActivityIndicator color={theme.colors.primary} />
        </View>
      </Screen>
    );
  }

  if (!state.data) {
    return (
      <Screen title="Add example" back>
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

  const word = state.data;

  return (
    <Screen
      title={exampleId ? 'Edit example' : 'Add example'}
      back
      subtitle={`${word.word}${word.hindiMeaning ? ` · ${word.hindiMeaning}` : ''}`}
    >
      <Card style={styles.wordCard}>
        <AppText variant="smallStrong">Write a sentence that fits a real situation</AppText>
        <AppText variant="small" color={theme.colors.textMuted}>
          Use the target word naturally. Avoid sentences that only define the word.
        </AppText>
      </Card>

      <View style={styles.group}>
        <AppText variant="smallStrong" style={styles.label}>
          Context
        </AppText>
        <View style={styles.chips}>
          {CONTEXTS.map((item) => (
            <Chip
              key={item}
              label={CONTEXT_LABELS[item] ?? item}
              selected={selectedContext === item}
              onPress={() => setSelectedContext(item)}
            />
          ))}
        </View>
      </View>

      <TextField
        label="English sentence"
        required
        value={english}
        onChangeText={setEnglish}
        placeholder="e.g. I escalated the login defect to the release manager."
        multiline
        minHeight={104}
        hint="Use the word itself in the sentence so quizzes can create a fill-in-the-blank question."
      />
      {english.trim() ? (
        <Button
          label="Hear this sentence"
          variant="ghost"
          icon="volume-medium-outline"
          onPress={() => speakEnglish(english, 0.85)}
        />
      ) : null}

      <TextField
        label="Hindi translation"
        value={hindi}
        onChangeText={setHindi}
        placeholder="e.g. मैंने लॉगिन डिफ़ेक्ट को रिलीज़ मैनेजर तक बढ़ाया।"
        multiline
        minHeight={88}
        hint="Optional, but useful for revision and Hindi practice."
      />

      <View style={styles.actions}>
        <Button
          label={exampleId ? 'Save example' : 'Add example'}
          icon="checkmark"
          onPress={save}
          loading={saving}
          style={styles.flex}
        />
        <Button label="Cancel" variant="secondary" onPress={navigation.pop} style={styles.flex} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  wordCard: { gap: 4, marginBottom: 16 },
  group: { gap: 8, marginBottom: 16 },
  label: { marginLeft: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 20 },
  flex: { flex: 1 },
});
