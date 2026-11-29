import React, { useEffect, useMemo, useRef, useState } from 'react';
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
import type { Example, ExampleContext, VocabularyWord } from '../types';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Badge } from '../components/Badge';
import { Chip } from '../components/Chip';
import { EmptyState } from '../components/EmptyState';
import { HeroBackdrop } from '../components/HeroBackdrop';
import { ProgressBar } from '../components/ProgressBar';

type Level = 'everyday' | 'office' | 'qa';

interface SpeakItem {
  word: VocabularyWord;
  example: Example;
  text: string;
  level: Level;
}

const LEVELS: Array<{
  key: Level;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  detail: string;
}> = [
  { key: 'everyday', label: 'Everyday', icon: 'sunny-outline', detail: 'Short daily office sentences' },
  { key: 'office', label: 'Office', icon: 'briefcase-outline', detail: 'Meetings, calls, and email' },
  { key: 'qa', label: 'QA', icon: 'bug-outline', detail: 'Testing and release updates' },
];

function levelForContext(context: ExampleContext): Level {
  if (context === 'qa') return 'qa';
  if (context === 'meeting' || context === 'email') return 'office';
  return 'everyday';
}

export function SpeakScreen() {
  const theme = useTheme();
  const { settings } = useAppSettings();
  const navigation = useNavigation();
  const state = useAsync<SpeakItem[]>(async () => {
    const words = await getRandomWordsWithExamples(30);
    const items: SpeakItem[] = [];
    for (const word of words) {
      for (const example of word.examples) {
        items.push({
          word,
          example,
          text: example.english,
          level: levelForContext(example.context),
        });
      }
    }
    return items;
  }, []);

  const [level, setLevel] = useState<Level>('everyday');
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

  const allItems = state.data ?? [];
  const items = useMemo(() => allItems.filter((entry) => entry.level === level), [allItems, level]);
  const counts = useMemo(() => {
    const next: Record<Level, number> = { everyday: 0, office: 0, qa: 0 };
    for (const entry of allItems) next[entry.level] += 1;
    return next;
  }, [allItems]);
  const activeLevel = LEVELS.find((entry) => entry.key === level) ?? LEVELS[0];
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
          : 'Text-to-speech works here, but speech recognition requires a native development build.',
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
          : 'Allow microphone and speech-recognition permission in your device settings, then try again. You can still listen and practise aloud without scoring.',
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
        'No speaking score was created because this was self-reported. Use microphone practice for word-match feedback.',
      );
    } catch (err) {
      Alert.alert('Could not save', err instanceof Error ? err.message : 'Try again.');
    }
  };

  const changeItem = (nextIndex: number) => {
    resetAttempt();
    setIndex(Math.max(0, Math.min(items.length - 1, nextIndex)));
  };

  const changeLevel = (next: Level) => {
    resetAttempt();
    setLevel(next);
    setIndex(0);
  };

  const listen = (slow = false) => {
    if (!item) return;
    void speakEnglish(item.text, slow ? Math.max(0.5, settings.ttsRate * 0.7) : settings.ttsRate);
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

  if (allItems.length === 0) {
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

  if (!item) {
    return (
      <Screen title="Speak" subtitle="Build confidence with short work sentences.">
        <Card>
          <EmptyState
            icon="mic-outline"
            title="No sentences in this level"
            message="Try another level. Everyday has the shortest sentences, and QA has testing updates."
            actionLabel="Show everyday sentences"
            onAction={() => changeLevel('everyday')}
          />
        </Card>
      </Screen>
    );
  }

  const progress = items.length <= 1 ? 1 : index / (items.length - 1);

  return (
    <Screen title="Speak" subtitle="Listen, repeat, then record one work sentence.">
      <Card
        style={[
          styles.hero,
          {
            backgroundColor: theme.colors.hero,
            borderColor: theme.colors.hero,
            shadowColor: theme.colors.hero,
            shadowOpacity: theme.dark ? 0.5 : 0.24,
          },
        ]}
      >
        <HeroBackdrop />
        <View style={styles.heroTop}>
          <View style={styles.heroLabelRow}>
            <Ionicons name="mic" size={13} color={theme.colors.accent} />
            <AppText variant="tiny" color={theme.colors.heroMuted}>
              SPEAK WITH CONFIDENCE
            </AppText>
          </View>
          <Badge label={`${items.length} sentences`} tone="warning" />
        </View>
        <AppText variant="title" color={theme.colors.onHero} style={styles.heroTitle}>
          {activeLevel.label} speaking
        </AppText>
        <AppText variant="small" color={theme.colors.heroMuted}>
          {activeLevel.detail}. Listen once, say it aloud twice, then record. Short sentences build
          fluency faster than long ones.
        </AppText>
        <View style={styles.steps}>
          {[
            { icon: 'headset-outline' as const, label: 'Listen' },
            { icon: 'repeat-outline' as const, label: 'Repeat' },
            { icon: 'mic-outline' as const, label: 'Record' },
          ].map((step, stepIndex) => (
            <View key={step.label} style={styles.step}>
              <View style={styles.stepIcon}>
                <Ionicons name={step.icon} size={16} color={theme.colors.onHero} />
              </View>
              <AppText variant="tiny" color={theme.colors.heroMuted}>
                {stepIndex + 1}. {step.label}
              </AppText>
            </View>
          ))}
        </View>
      </Card>

      <View style={styles.levelRow}>
        {LEVELS.map((entry) => (
          <Chip
            key={entry.key}
            label={`${entry.label} (${counts[entry.key]})`}
            icon={entry.icon}
            selected={level === entry.key}
            onPress={() => changeLevel(entry.key)}
          />
        ))}
      </View>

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
            size={19}
            color={supported ? theme.colors.success : theme.colors.warning}
          />
          <AppText variant="smallStrong" style={styles.supportText}>
            {supported
              ? 'Microphone word-match practice is available.'
              : Platform.OS === 'web'
                ? 'Listening mode is available in this browser.'
                : 'Listening mode only in this build.'}
          </AppText>
        </View>
        <AppText variant="small" color={theme.colors.textMuted}>
          {supported
            ? 'The app compares recognized words with the target sentence. It does not score pronunciation, accent, or fluency.'
            : 'You can still play the sentence, repeat it aloud, and mark self-practice. Use Chrome or Edge over HTTPS for microphone scoring.'}
        </AppText>
      </Card>

      <View style={styles.progressRow}>
        <AppText variant="tiny" color={theme.colors.textSoft}>
          SENTENCE {index + 1} OF {items.length}
        </AppText>
        <AppText variant="tiny" color={theme.colors.textSoft}>
          {Math.round(progress * 100)}%
        </AppText>
      </View>
      <ProgressBar value={progress} height={6} />

      <View style={styles.navRow}>
        <Pressable
          onPress={() => changeItem(index - 1)}
          disabled={index === 0}
          accessibilityRole="button"
          accessibilityLabel="Previous sentence"
          style={({ pressed }) => [
            styles.navButton,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
              opacity: index === 0 ? 0.4 : pressed ? 0.7 : 1,
            },
          ]}
        >
          <Ionicons name="chevron-back" size={19} color={theme.colors.text} />
        </Pressable>
        <AppText variant="small" color={theme.colors.textMuted}>
          {item.word.word}
        </AppText>
        <Pressable
          onPress={() => changeItem(index + 1)}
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
          <Badge label={CONTEXT_LABELS[item.example.context] ?? item.example.context} tone="primary" />
          <View style={styles.listenRow}>
            <Pressable
              onPress={() => listen(true)}
              accessibilityRole="button"
              accessibilityLabel="Play the sentence slowly"
              style={({ pressed }) => [
                styles.smallButton,
                { backgroundColor: theme.colors.accentSoft, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Ionicons name="volume-low" size={16} color={theme.colors.accentText} />
              <AppText variant="tiny" color={theme.colors.accentText}>
                Slow
              </AppText>
            </Pressable>
            <Pressable
              onPress={() => listen(false)}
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
        </View>
        <AppText variant="heading" style={styles.target}>
          {item.text}
        </AppText>
        {settings.showHindi && item.example.hindi ? (
          <AppText variant="small" color={theme.colors.textMuted}>
            {item.example.hindi}
          </AppText>
        ) : null}
        <View style={styles.wordRow}>
          <Badge label={item.word.word} tone="success" />
          {item.word.partOfSpeech ? (
            <Badge label={item.word.partOfSpeech} tone="neutral" />
          ) : null}
        </View>
        {item.word.definition ? (
          <AppText variant="small" color={theme.colors.textMuted}>
            {item.word.definition}
          </AppText>
        ) : null}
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
        <AppText variant="tiny" color={theme.colors.textSoft} align="center">
          Speak at a normal speed. Do not worry about a perfect accent.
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
            <View style={styles.flex}>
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
              onPress={() => changeItem(index + 1)}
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

      <Card style={styles.tipCard}>
        <View style={styles.tipRow}>
          <Ionicons name="bulb-outline" size={19} color={theme.colors.accentText} />
          <AppText variant="smallStrong" style={styles.flex}>
            Three small speaking habits
          </AppText>
        </View>
        <AppText variant="small" color={theme.colors.textMuted}>
          1. Pause between phrases instead of rushing. 2. Say the key word a little louder. 3. Repeat
          the same sentence three times before moving on.
        </AppText>
      </Card>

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
  flex: { flex: 1 },
  hero: { gap: 9, padding: 18, overflow: 'hidden', borderWidth: 1, shadowRadius: 20, shadowOffset: { width: 0, height: 9 }, elevation: 4 },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  heroLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  heroTitle: { fontSize: 25, lineHeight: 31 },
  steps: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingRight: 4 },
  stepIcon: { width: 26, height: 26, borderRadius: 9, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.16)' },
  levelRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 13 },
  supportCard: { gap: 6, borderWidth: 1, padding: 13, marginTop: 12 },
  supportRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  supportText: { flex: 1 },
  progressRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, marginBottom: 6 },
  navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, marginTop: 8 },
  navButton: { width: 40, height: 40, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, alignItems: 'center', justifyContent: 'center' },
  targetCard: { marginTop: 10, gap: 9, padding: 18 },
  targetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  listenRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  smallButton: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 6, borderRadius: 10 },
  playButton: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  target: { fontSize: 22, lineHeight: 30 },
  wordRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 2 },
  recordArea: { alignItems: 'center', gap: 7, marginTop: 20 },
  micButton: { width: 78, height: 78, borderRadius: 28, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 4 },
  errorCard: { marginTop: 14, borderWidth: 1 },
  resultCard: { marginTop: 16, gap: 8 },
  resultHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 },
  resultActions: { flexDirection: 'row', gap: 9, marginTop: 8 },
  manual: { marginTop: 6 },
  tipCard: { marginTop: 12, gap: 7 },
  tipRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  linksCard: { marginTop: 12, gap: 8 },
  linkRow: { flexDirection: 'row', gap: 9, marginTop: 2 },
});
