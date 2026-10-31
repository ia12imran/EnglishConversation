import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { useAppSettings } from '../state/AppProvider';
import { useNavigation } from '../navigation/NavigationContext';
import { useAsync } from '../hooks/useAsync';
import { getRandomWordsWithExamples } from '../db/vocabularyRepo';
import { recordPracticeResult, saveSentenceSubmission } from '../db/progressRepo';
import { compareSpeechTranscript, type SpeechComparison } from '../lib/speech';
import {
  isSpeechRecognitionSupported,
  requestSpeechPermission,
  startRecognition,
  type RecognitionSession,
} from '../services/speechRecognition';
import { speakEnglish, stopSpeaking } from '../services/tts';
import { CONTEXT_LABELS } from '../constants';
import type { Example, VocabularyWord } from '../types';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { EmptyState } from '../components/EmptyState';

interface SpeakItem {
  word: VocabularyWord;
  example: Example | null;
  text: string;
}

export function SpeakScreen() {
  const theme = useTheme();
  const { settings } = useAppSettings();
  const navigation = useNavigation();
  const state = useAsync<SpeakItem[]>(async () => {
    const words = await getRandomWordsWithExamples(18);
    return words.map((word) => {
      const example = word.examples[0] ?? null;
      return { word, example, text: example?.english ?? word.word };
    });
  }, []);

  const [index, setIndex] = useState(0);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [partial, setPartial] = useState('');
  const [comparison, setComparison] = useState<SpeechComparison | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recorded, setRecorded] = useState(false);
  const sessionRef = useRef<RecognitionSession | null>(null);
  const recordedRef = useRef(false);
  const supported = isSpeechRecognitionSupported();

  const items = state.data ?? [];
  const item = items[index];

  useEffect(() => {
    return () => {
      sessionRef.current?.stop();
      void stopSpeaking();
    };
  }, []);

  const resetAttempt = () => {
    sessionRef.current?.stop();
    sessionRef.current = null;
    setListening(false);
    setTranscript('');
    setPartial('');
    setComparison(null);
    setError(null);
    setRecorded(false);
    recordedRef.current = false;
  };

  const finishAttempt = async (text: string, target: SpeakItem) => {
    const result = compareSpeechTranscript(text, target.text);
    setComparison(result);
    setTranscript(text);
    setPartial('');
    setListening(false);
    if (recordedRef.current) return;
    recordedRef.current = true;
    setRecorded(true);
    const outcome =
      result.verdict === 'close' ? 'correct' : result.verdict === 'almost' ? 'partial' : 'incorrect';
    try {
      await saveSentenceSubmission({
        wordId: target.word.id,
        mode: 'speak',
        prompt: target.text,
        original: text,
        corrected: target.text,
        score: result.score,
        issues: [],
        source: 'offline',
      });
      await recordPracticeResult({
        wordId: target.word.id,
        mode: 'speak',
        outcome,
        score: result.score,
        details: { method: 'speech-recognition', wordMatchOnly: true },
      });
    } catch {
      // Feedback stays visible even if progress storage fails; the next attempt can retry.
    }
  };

  const start = async () => {
    if (!item) return;
    if (!supported) {
      Alert.alert(
        Platform.OS === 'web'
          ? 'Speech recognition is not available in this browser'
          : 'Speech recognition needs a development build',
        Platform.OS === 'web'
          ? 'Use a supported browser such as Chrome or Edge over HTTPS (localhost works). You can still listen and practise aloud without scoring.'
          : 'Text-to-speech works here, but the speech-recognition module is native and is not included in Expo Go. Build the APK or a development build to use it.',
      );
      return;
    }
    resetAttempt();
    const granted = await requestSpeechPermission();
    if (!granted) {
      Alert.alert(
        'Microphone permission needed',
        Platform.OS === 'web'
          ? 'Allow microphone access in your browser, then try again. You can still listen and practise aloud without scoring.'
          : 'Allow microphone and speech-recognition permission in Android settings, then try again. You can still listen and practise aloud without scoring.',
      );
      return;
    }
    setListening(true);
    setError(null);
    sessionRef.current = startRecognition({
      onPartial: (next) => setPartial(next),
      onFinal: (final) => {
        sessionRef.current?.stop();
        sessionRef.current = null;
        if (final.trim()) {
          void finishAttempt(final.trim(), item);
        } else {
          setListening(false);
          setError('No words were recognized. Try again in a quieter place and speak clearly.');
        }
      },
      onError: (message) => {
        sessionRef.current?.stop();
        sessionRef.current = null;
        setListening(false);
        setError(message);
      },
      onEnd: () => {
        setListening(false);
        sessionRef.current?.stop();
        sessionRef.current = null;
      },
    });
  };

  const stop = () => {
    sessionRef.current?.stop();
    sessionRef.current = null;
    setListening(false);
    if (partial.trim() && !transcript) {
      setError('Recording stopped before a final result. Tap Start and try again.');
    }
  };

  const noteManualPractice = async () => {
    if (!item) return;
    try {
      await recordPracticeResult({
        wordId: item.word.id,
        mode: 'speak',
        outcome: 'completed',
        details: { method: 'self-reported', note: 'No microphone assessment' },
      });
      setRecorded(true);
      Alert.alert(
        'Practice noted',
        'No speaking score was created because this was self-reported. Use microphone practice in a development build for word-match feedback.',
      );
    } catch (err) {
      Alert.alert('Could not save', err instanceof Error ? err.message : 'Try again.');
    }
  };

  const changeItem = (nextIndex: number) => {
    resetAttempt();
    setIndex(nextIndex);
  };

  if (state.loading) {
    return (
      <Screen title="Speak" scroll={false}>
        <View style={styles.center}>
          <ActivityIndicator color={theme.colors.primary} />
          <AppText variant="small" color={theme.colors.textMuted}>
            Loading speaking prompts…
          </AppText>
        </View>
      </Screen>
    );
  }

  if (!item) {
    return (
      <Screen title="Speak" subtitle="Build confidence with short work sentences.">
        <Card>
          <EmptyState
            icon="mic-outline"
            title="No speaking prompts yet"
            message="Add words with examples, or import a list, then use the starter examples for speaking practice."
            actionLabel="Import vocabulary"
            onAction={() => navigation.push({ name: 'import' })}
          />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen title="Speak" subtitle="Say a real work sentence aloud.">
      <Card
        style={[
          styles.supportCard,
          {
            backgroundColor: supported ? theme.colors.successSoft : theme.colors.warningSoft,
            borderColor: supported ? theme.colors.success : theme.colors.warning,
          },
        ]}
      >
        <View style={styles.supportRow}>
          <Ionicons
            name={supported ? 'mic-circle-outline' : 'information-circle-outline'}
            size={20}
            color={supported ? theme.colors.success : theme.colors.warning}
          />
          <AppText variant="smallStrong" style={styles.supportText}>
            {supported
              ? 'Microphone word-match practice is available.'
              : Platform.OS === 'web'
                ? 'Microphone practice is not supported in this browser.'
                : 'Listening mode only in this build.'}
          </AppText>
        </View>
        <AppText variant="small" color={theme.colors.textMuted}>
          {supported
            ? 'The app compares recognized words with the target sentence. It does not score pronunciation, accent, or fluency.'
            : Platform.OS === 'web'
              ? 'Use Chrome or Edge over HTTPS (localhost works). You can still play the sentence and practise aloud.'
              : 'Speech recognition needs a development build or the Android APK. You can still play the sentence and practise aloud.'}
        </AppText>
        {!supported && Platform.OS !== 'web' ? (
          <Button
            label="How to build the APK"
            variant="secondary"
            icon="construct-outline"
            onPress={() => navigation.switchTab('settings')}
          />
        ) : null}
      </Card>

      <View style={styles.navRow}>
        <Pressable
          onPress={() => changeItem(Math.max(0, index - 1))}
          disabled={index === 0}
          accessibilityRole="button"
          accessibilityLabel="Previous sentence"
          style={({ pressed }) => [
            styles.navButton,
            { backgroundColor: theme.colors.surface, borderColor: theme.colors.border, opacity: index === 0 ? 0.4 : pressed ? 0.7 : 1 },
          ]}
        >
          <Ionicons name="chevron-back" size={19} color={theme.colors.text} />
        </Pressable>
        <AppText variant="small" color={theme.colors.textMuted}>
          {index + 1} of {items.length}
        </AppText>
        <Pressable
          onPress={() => changeItem(Math.min(items.length - 1, index + 1))}
          disabled={index === items.length - 1}
          accessibilityRole="button"
          accessibilityLabel="Next sentence"
          style={({ pressed }) => [
            styles.navButton,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
              opacity: index === items.length - 1 ? 0.4 : pressed ? 0.7 : 1,
            },
          ]}
        >
          <Ionicons name="chevron-forward" size={19} color={theme.colors.text} />
        </Pressable>
      </View>

      <Card style={styles.targetCard}>
        <View style={styles.targetHeader}>
          <Badge
            label={item.example ? CONTEXT_LABELS[item.example.context] ?? item.example.context : 'Word'}
            tone="primary"
          />
          <Pressable
            onPress={() => speakEnglish(item.text, settings.ttsRate)}
            accessibilityRole="button"
            accessibilityLabel="Play the sentence"
            style={({ pressed }) => [
              styles.playButton,
              { backgroundColor: theme.colors.primarySoft, opacity: pressed ? 0.7 : 1 },
            ]}
          >
            <Ionicons name="volume-high" size={22} color={theme.colors.primary} />
          </Pressable>
        </View>
        <AppText variant="heading" style={styles.target}>
          {item.text}
        </AppText>
        {settings.showHindi && item.example?.hindi ? (
          <AppText variant="small" color={theme.colors.textMuted}>
            {item.example.hindi}
          </AppText>
        ) : null}
        <AppText variant="tiny" color={theme.colors.textSoft}>
          Target word: {item.word.word} · listen once, then say it at a comfortable speed.
        </AppText>
      </Card>

      <View style={styles.recordArea}>
        <Pressable
          onPress={listening ? stop : start}
          accessibilityRole="button"
          accessibilityLabel={listening ? 'Stop recording' : 'Start recording'}
          accessibilityState={{ busy: listening }}
          style={({ pressed }) => [
            styles.micButton,
            {
              backgroundColor: listening ? theme.colors.danger : theme.colors.primary,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <Ionicons name={listening ? 'stop' : 'mic'} size={34} color="#FFFFFF" />
        </Pressable>
        <AppText variant="smallStrong" color={listening ? theme.colors.danger : theme.colors.text}>
          {listening ? 'Listening… tap to stop' : 'Tap to record'}
        </AppText>
        {listening && partial ? (
          <AppText variant="small" color={theme.colors.textMuted} align="center">
            “{partial}”
          </AppText>
        ) : null}
      </View>

      {error ? (
        <Card style={[styles.errorCard, { backgroundColor: theme.colors.dangerSoft, borderColor: theme.colors.danger }]}>
          <AppText variant="small" color={theme.colors.danger}>
            {error}
          </AppText>
        </Card>
      ) : null}

      {comparison ? (
        <Card style={styles.resultCard}>
          <View style={styles.resultHeader}>
            <View>
              <AppText variant="smallStrong">Word-match result</AppText>
              <AppText variant="tiny" color={theme.colors.textSoft}>
                Recognized words: “{transcript}”
              </AppText>
            </View>
            <Badge
              label={
                comparison.verdict === 'close'
                  ? 'Close'
                  : comparison.verdict === 'almost'
                    ? 'Almost'
                    : 'Practise'
              }
              tone={
                comparison.verdict === 'close'
                  ? 'success'
                  : comparison.verdict === 'almost'
                    ? 'warning'
                    : 'danger'
              }
            />
          </View>
          <AppText variant="display" color={theme.colors.primary}>
            {comparison.score}%
          </AppText>
          <AppText variant="small" color={theme.colors.textMuted}>
            {comparison.note}
          </AppText>
          {comparison.missingWords.length > 0 ? (
            <AppText variant="small" color={theme.colors.textSoft}>
              Words the recognizer did not match: {comparison.missingWords.join(', ')}
            </AppText>
          ) : null}
          {comparison.extraWords.length > 0 ? (
            <AppText variant="small" color={theme.colors.textSoft}>
              Extra words recognized: {comparison.extraWords.join(', ')}
            </AppText>
          ) : null}
          <View style={styles.resultActions}>
            <Button label="Try again" icon="mic-outline" onPress={start} style={styles.flex} />
            <Button
              label="Next sentence"
              variant="secondary"
              icon="arrow-forward"
              onPress={() => changeItem(Math.min(items.length - 1, index + 1))}
              style={styles.flex}
            />
          </View>
        </Card>
      ) : null}

      <Button
        label={recorded ? 'Practice noted' : 'I practised aloud (no scoring)'}
        variant="ghost"
        icon="checkmark-outline"
        onPress={noteManualPractice}
        style={styles.manual}
      />

      <Card style={styles.linksCard}>
        <AppText variant="subheading">Practise a full conversation</AppText>
        <AppText variant="small" color={theme.colors.textMuted}>
          Use the office scenarios for guided dialogues, or connect an AI backend for optional roleplay.
        </AppText>
        <View style={styles.linkRow}>
          <Button
            label="Scenarios"
            variant="secondary"
            icon="briefcase-outline"
            onPress={() => navigation.push({ name: 'scenarios' })}
            style={styles.flex}
          />
          <Button
            label="AI roleplay"
            variant="secondary"
            icon="chatbubbles-outline"
            onPress={() => navigation.push({ name: 'conversation' })}
            style={styles.flex}
          />
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 30 },
  supportCard: { gap: 8, borderWidth: 1, padding: 14 },
  supportRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  supportText: { flex: 1 },
  navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16, marginTop: 14 },
  navButton: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  targetCard: { marginTop: 10, gap: 9, padding: 18 },
  targetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  playButton: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  target: { fontSize: 22, lineHeight: 30 },
  recordArea: { alignItems: 'center', gap: 9, marginTop: 20 },
  micButton: {
    width: 78,
    height: 78,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 4,
  },
  errorCard: { marginTop: 14, borderWidth: 1 },
  resultCard: { marginTop: 16, gap: 8 },
  resultHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  resultActions: { flexDirection: 'row', gap: 9, marginTop: 8 },
  flex: { flex: 1 },
  manual: { marginTop: 6 },
  linksCard: { marginTop: 14, gap: 8 },
  linkRow: { flexDirection: 'row', gap: 9, marginTop: 2 },
});
