import React, { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, StyleSheet, Switch, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { useAppSettings } from '../state/AppProvider';
import { useNavigation } from '../navigation/NavigationContext';
import { clearAiCache } from '../db/contentRepo';
import { resetLearningProgress } from '../db/progressRepo';
import { clearAiToken, getAiToken, setAiToken } from '../services/secrets';
import { testAiConnection } from '../services/ai';
import { exportProgressJson, exportVocabularyCsv } from '../services/exportService';
import { speakEnglish } from '../services/tts';
import { DAILY_TARGET_OPTIONS, TTS_RATE_OPTIONS } from '../constants';
import { useAsync } from '../hooks/useAsync';
import { getDashboardStats } from '../db/progressRepo';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { TextField } from '../components/TextField';
import { SectionHeader } from '../components/SectionHeader';
import { Badge } from '../components/Badge';

function SettingRow({
  icon,
  title,
  detail,
  control,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  detail: string;
  control: React.ReactNode;
}) {
  const theme = useTheme();
  return (
    <View style={styles.settingRow}>
      <View style={[styles.settingIcon, { backgroundColor: theme.colors.surfaceAlt }]}>
        <Ionicons name={icon} size={18} color={theme.colors.primary} />
      </View>
      <View style={styles.flex}>
        <AppText variant="smallStrong">{title}</AppText>
        <AppText variant="tiny" color={theme.colors.textMuted}>
          {detail}
        </AppText>
      </View>
      {control}
    </View>
  );
}

export function SettingsScreen() {
  const theme = useTheme();
  const navigation = useNavigation();
  const { settings, updateSettings } = useAppSettings();
  const statsState = useAsync(() => getDashboardStats(settings.dailyTarget), [settings.dailyTarget]);
  const [backendUrl, setBackendUrl] = useState(settings.aiBackendUrl);
  const [token, setToken] = useState('');
  const [savingAi, setSavingAi] = useState(false);
  const [testing, setTesting] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    setBackendUrl(settings.aiBackendUrl);
  }, [settings.aiBackendUrl]);

  useEffect(() => {
    getAiToken().then(setToken).catch(() => setToken(''));
  }, []);

  const saveAi = async (showAlert = true) => {
    setSavingAi(true);
    try {
      await updateSettings({ aiBackendUrl: backendUrl.trim() });
      await setAiToken(token);
      if (showAlert) Alert.alert('AI settings saved', 'The access token is stored in secure device storage.');
    } catch (error) {
      Alert.alert('Could not save AI settings', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setSavingAi(false);
    }
  };

  const testConnection = async () => {
    if (!backendUrl.trim()) {
      Alert.alert('Backend URL needed', 'Enter the HTTPS URL of your AI proxy first.');
      return;
    }
    setTesting(true);
    try {
      await updateSettings({ aiBackendUrl: backendUrl.trim() });
      await setAiToken(token);
      const message = await testAiConnection();
      Alert.alert('Connection works', message);
    } catch (error) {
      Alert.alert('Connection failed', error instanceof Error ? error.message : 'Check the URL and backend.');
    } finally {
      setTesting(false);
    }
  };

  const clearToken = async () => {
    await clearAiToken();
    setToken('');
    Alert.alert('Token cleared', 'The secure AI access token was removed from this device.');
  };

  const clearCache = async () => {
    setBusy('cache');
    try {
      await clearAiCache();
      Alert.alert('AI cache cleared', 'Cached AI responses were removed. Offline content is unchanged.');
    } catch (error) {
      Alert.alert('Could not clear cache', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setBusy(null);
    }
  };

  const exportCsv = async () => {
    setBusy('csv');
    try {
      await exportVocabularyCsv();
    } catch (error) {
      Alert.alert('Export failed', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setBusy(null);
    }
  };

  const exportJson = async () => {
    setBusy('json');
    try {
      await exportProgressJson();
    } catch (error) {
      Alert.alert('Export failed', error instanceof Error ? error.message : 'Try again.');
    } finally {
      setBusy(null);
    }
  };

  const confirmReset = () => {
    Alert.alert(
      'Reset all learning progress?',
      'This deletes learning events, sentence submissions, grammar and scenario completion, and all word mastery. Your vocabulary and examples stay. This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset progress',
          style: 'destructive',
          onPress: async () => {
            setBusy('reset');
            try {
              await resetLearningProgress();
              statsState.reload();
              Alert.alert('Progress reset', 'Your vocabulary is intact. All learning progress starts from zero.');
            } catch (error) {
              Alert.alert('Could not reset', error instanceof Error ? error.message : 'Try again.');
            } finally {
              setBusy(null);
            }
          },
        },
      ],
    );
  };

  const aiConfigured = settings.aiEnabled && Boolean(settings.aiBackendUrl);

  return (
    <Screen title="Settings" subtitle="Everything important works offline.">
      <SectionHeader title="Appearance" />
      <Card style={styles.card}>
        <AppText variant="smallStrong">Theme</AppText>
        <View style={styles.chips}>
          {(['system', 'light', 'dark'] as const).map((option) => (
            <Chip
              key={option}
              label={option === 'system' ? 'System' : option === 'light' ? 'Light' : 'Dark'}
              selected={settings.theme === option}
              onPress={() => updateSettings({ theme: option })}
              icon={option === 'system' ? 'phone-portrait-outline' : option === 'light' ? 'sunny-outline' : 'moon-outline'}
            />
          ))}
        </View>
        <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />
        <SettingRow
          icon="language-outline"
          title="Show Hindi meanings"
          detail="Hide Hindi in word cards when you want a harder recall challenge."
          control={
            <Switch
              value={settings.showHindi}
              onValueChange={(value) => updateSettings({ showHindi: value })}
              trackColor={{ false: theme.colors.surfaceStrong, true: theme.colors.primary }}
              thumbColor="#FFFFFF"
            />
          }
        />
      </Card>

      <SectionHeader title="Daily practice" subtitle="A realistic target is better than a perfect one." />
      <Card style={styles.card}>
        <AppText variant="smallStrong">New words per study session</AppText>
        <View style={styles.chips}>
          {DAILY_TARGET_OPTIONS.map((value) => (
            <Chip
              key={value}
              label={`${value} words`}
              selected={settings.dailyTarget === value}
              onPress={() => updateSettings({ dailyTarget: value })}
            />
          ))}
        </View>
        <AppText variant="tiny" color={theme.colors.textMuted}>
          Today: {statsState.data?.studiedToday ?? 0} studied · {statsState.data?.dueCount ?? 0} due for revision.
        </AppText>
      </Card>

      <SectionHeader title="Listening" subtitle="Text-to-speech uses your device’s installed English voice." />
      <Card style={styles.card}>
        <AppText variant="smallStrong">Speaking speed</AppText>
        <View style={styles.chips}>
          {TTS_RATE_OPTIONS.map((option) => (
            <Chip
              key={option.label}
              label={option.label}
              selected={Math.abs(settings.ttsRate - option.value) < 0.001}
              onPress={() => updateSettings({ ttsRate: option.value })}
            />
          ))}
        </View>
        <Button
          label="Hear a sample sentence"
          variant="secondary"
          icon="volume-high-outline"
          onPress={() =>
            speakEnglish(
              'I will share the test summary after the stand-up meeting.',
              settings.ttsRate,
            )
          }
        />
        <AppText variant="tiny" color={theme.colors.textMuted}>
          Voice quality depends on the voice installed in Android settings. The app does not claim human-like
          pronunciation coaching.
        </AppText>
      </Card>

      <SectionHeader title="Vocabulary" subtitle="Import, export, and edit your own list." />
      <Card style={styles.card}>
        <Button label="Import vocabulary" icon="cloud-upload-outline" onPress={() => navigation.push({ name: 'import' })} />
        <Button
          label="Add a word manually"
          variant="secondary"
          icon="add"
          onPress={() => navigation.push({ name: 'editWord' })}
        />
        <Button
          label="Search vocabulary"
          variant="secondary"
          icon="search"
          onPress={() => navigation.push({ name: 'search' })}
        />
        <Button
          label="Collections"
          variant="secondary"
          icon="albums-outline"
          onPress={() => navigation.push({ name: 'collections' })}
        />
      </Card>

      <SectionHeader title="Your data" subtitle="Export a copy whenever you want." />
      <Card style={styles.card}>
        <Button
          label="Export vocabulary as CSV"
          variant="secondary"
          icon="download-outline"
          onPress={exportCsv}
          loading={busy === 'csv'}
        />
        <Button
          label="Export progress as JSON"
          variant="secondary"
          icon="document-text-outline"
          onPress={exportJson}
          loading={busy === 'json'}
        />
        <AppText variant="tiny" color={theme.colors.textMuted}>
          CSV opens in Excel with Hindi preserved as UTF-8. JSON includes settings, words, learning events, and
          sentence checks. AI access tokens are never exported.
        </AppText>
        <View style={[styles.divider, { backgroundColor: theme.colors.border }]} />
        <Button
          label="Reset learning progress"
          variant="danger"
          icon="refresh-outline"
          onPress={confirmReset}
          loading={busy === 'reset'}
        />
        <AppText variant="tiny" color={theme.colors.textMuted}>
          Reset removes history and mastery but keeps your vocabulary, examples, and collections.
        </AppText>
      </Card>

      <SectionHeader title="Optional AI" subtitle="The app is fully usable without it." />
      <Card style={styles.card}>
        <View style={styles.aiStatus}>
          <View style={styles.flex}>
            <AppText variant="smallStrong">AI features</AppText>
            <AppText variant="tiny" color={theme.colors.textMuted}>
              AI examples, sentence review, and roleplay use a backend you control. The app never stores a
              provider API key.
            </AppText>
          </View>
          <Badge label={aiConfigured ? 'Configured' : 'Off'} tone={aiConfigured ? 'success' : 'neutral'} />
        </View>
        <SettingRow
          icon="sparkles-outline"
          title="Enable AI features"
          detail="Off by default. Every AI button also shows a fallback."
          control={
            <Switch
              value={settings.aiEnabled}
              onValueChange={(value) => updateSettings({ aiEnabled: value })}
              trackColor={{ false: theme.colors.surfaceStrong, true: theme.colors.primary }}
              thumbColor="#FFFFFF"
            />
          }
        />
        <TextField
          label="AI backend URL"
          value={backendUrl}
          onChangeText={setBackendUrl}
          placeholder="https://your-ai-proxy.example.com"
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          hint="The Node proxy in the server/ folder is included. Deploy it yourself and keep AI_API_KEY on the server."
        />
        <TextField
          label="Access token (optional)"
          value={token}
          onChangeText={setToken}
          placeholder="Bearer token for your backend"
          autoCapitalize="none"
          autoCorrect={false}
          secureTextEntry
          hint="Stored with the device secure store. Not included in exports."
        />
        <View style={styles.buttonRow}>
          <Button label="Save AI settings" onPress={() => saveAi()} loading={savingAi} style={styles.flex} />
          <Button
            label="Test"
            variant="secondary"
            onPress={testConnection}
            loading={testing}
            style={styles.flex}
          />
        </View>
        <View style={styles.buttonRow}>
          <Button label="Clear token" variant="secondary" onPress={clearToken} style={styles.flex} />
          <Button
            label="Clear AI cache"
            variant="secondary"
            onPress={clearCache}
            loading={busy === 'cache'}
            style={styles.flex}
          />
        </View>
        <View style={styles.privacyBox}>
          <Ionicons name="shield-checkmark-outline" size={17} color={theme.colors.primary} />
          <AppText variant="tiny" color={theme.colors.textMuted} style={styles.flex}>
            When you use an AI feature, the word, sentence, or scenario you submit is sent to your configured
            backend. Without AI, no content leaves the device. Offline feedback is rule-based and limited.
          </AppText>
        </View>
        <Button
          label="How to deploy the secure backend"
          variant="ghost"
          icon="server-outline"
          onPress={() =>
            Alert.alert(
              'AI backend',
              'The repository includes server/index.mjs and server/.env.example. Deploy the Node service, set AI_API_KEY on the server, then paste its HTTPS URL here. Never put a provider key in the app.',
            )
          }
        />
      </Card>

      <SectionHeader title="Speaking" />
      <Card style={styles.card}>
        <SettingRow
          icon="mic-outline"
          title="Speech recognition"
          detail={
            Platform.OS === 'web'
              ? 'Uses the browser speech recognition (Chrome or Edge over HTTPS, or localhost). No audio is stored by the app.'
              : 'Requires a development build or APK because it uses a native module. Expo Go shows listening-only mode.'
          }
          control={<Badge label={Platform.OS === 'web' ? 'Browser' : 'Native'} tone="warning" />}
        />
        <AppText variant="tiny" color={theme.colors.textMuted}>
          The recognizer compares recognized words with the target sentence. It does not measure pronunciation,
          accent, or fluency, and recognition quality depends on your device and network.
        </AppText>
      </Card>

      <SectionHeader title="About" />
      <Card style={styles.card}>
        <View style={styles.aboutRow}>
          <View style={[styles.logo, { backgroundColor: theme.colors.primarySoft }]}>
            <Ionicons name="chatbubbles" size={24} color={theme.colors.primary} />
          </View>
          <View style={styles.flex}>
            <AppText variant="subheading">Office English Builder</AppText>
            <AppText variant="tiny" color={theme.colors.textMuted}>
              Version 1.0.0 · Local-first Android and web app
            </AppText>
          </View>
        </View>
        <AppText variant="small" color={theme.colors.textMuted}>
          Learn, practise, and speak workplace English. The starter pack is a curated collection of 50 words;
          imported words keep only the content you provide.
        </AppText>
        <View style={styles.badgeRow}>
          <Badge label="Offline first" tone="success" icon="cloud-offline-outline" />
          <Badge label="SQLite" tone="neutral" icon="server-outline" />
          <Badge label="No fake progress" tone="primary" icon="checkmark-circle-outline" />
        </View>
        <AppText variant="tiny" color={theme.colors.textSoft}>
          Mastery, streaks, and accuracy are estimates from assessed practice. They are not a certified
          language level. AI content can be wrong and must be reviewed before learning from it.
        </AppText>
      </Card>

      <AppText variant="tiny" color={theme.colors.textSoft} align="center" style={styles.footer}>
        Made for Indian QA and office professionals. Your vocabulary stays on your device.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  card: { gap: 11 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 4 },
  settingRow: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 2 },
  settingIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  buttonRow: { flexDirection: 'row', gap: 9 },
  aiStatus: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  privacyBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, padding: 11, borderRadius: 12, backgroundColor: 'rgba(120,134,153,0.08)' },
  aboutRow: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  logo: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  footer: { marginTop: 24, paddingHorizontal: 16 },
});
