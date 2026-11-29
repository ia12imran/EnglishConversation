import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme/ThemeProvider';
import { useAppSettings } from '../state/AppProvider';
import { useNavigation } from '../navigation/NavigationContext';
import { sendRoleplayMessage, AiUnavailableError, type ChatMessage } from '../services/ai';
import { SCENARIOS } from '../content/scenarios';
import { Screen } from '../components/Screen';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { TextField } from '../components/TextField';
import { Badge } from '../components/Badge';

const SUGGESTIONS: Record<string, string[]> = {
  default: [
    'Could you give me a quick update on the task?',
    'I need a little more time to finish this.',
    'Can we move our meeting to tomorrow?',
  ],
};

export function ConversationScreen({ scenarioId, title }: { scenarioId?: string; title?: string }) {
  const theme = useTheme();
  const { settings } = useAppSettings();
  const navigation = useNavigation();
  const scenario = SCENARIOS.find((entry) => entry.id === scenarioId);
  const scenarioTitle = title ?? scenario?.title ?? 'Everyday office conversation';
  const aiReady = settings.aiEnabled && Boolean(settings.aiBackendUrl);

  const initialGreeting: ChatMessage = {
    role: 'assistant',
    content: aiReady
      ? `Let’s roleplay: ${scenarioTitle}. You can start by greeting me or stating your situation. I will reply as a colleague.`
      : 'AI roleplay is optional. Configure your secure backend in Settings to start a conversation.',
  };
  const [messages, setMessages] = useState<ChatMessage[]>([initialGreeting]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const send = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;
    if (!aiReady) {
      Alert.alert(
        'AI is not configured',
        'This roleplay needs your own AI backend. Offline scenarios and speaking practice still work.',
      );
      return;
    }
    const history = messages.filter((message) => message.content.trim().length > 0);
    const userMessage: ChatMessage = { role: 'user', content: text };
    setMessages([...messages, userMessage]);
    setInput('');
    setSending(true);
    try {
      const reply = await sendRoleplayMessage({
        scenario: scenario
          ? `${scenarioTitle}. Goal: ${scenario.goal}`
          : `${scenarioTitle}. Keep the conversation practical and workplace-focused.`,
        history,
        message: text,
      });
      setMessages((current) => [...current, { role: 'assistant', content: reply }]);
    } catch (error) {
      const message =
        error instanceof AiUnavailableError
          ? error.message
          : error instanceof Error
            ? error.message
            : 'The AI request failed.';
      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content: `I could not reply. ${message} You can retry, or use the offline office scenarios.`,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const reset = () => setMessages([initialGreeting]);

  return (
    <Screen
      title="AI roleplay"
      back
      subtitle={scenarioTitle}
      headerless={false}
      bottomPadding={24}
      right={<Badge label={aiReady ? 'AI on' : 'Offline'} tone={aiReady ? 'success' : 'warning'} />}
    >
      {!aiReady ? (
        <Card style={[styles.notice, { backgroundColor: theme.colors.warningSoft, borderColor: theme.colors.warning }]}>
          <View style={styles.noticeRow}>
            <Ionicons name="information-circle-outline" size={20} color={theme.colors.warning} />
            <AppText variant="smallStrong" style={styles.flex}>
              AI roleplay is not configured
            </AppText>
          </View>
          <AppText variant="small" color={theme.colors.textMuted}>
            The app works without AI. To use roleplay, deploy the included Node proxy, keep the provider API
            key on that server, and paste the proxy URL in Settings.
          </AppText>
          <View style={styles.noticeActions}>
            <Button label="Open AI settings" variant="secondary" onPress={() => navigation.switchTab('settings')} style={styles.flex} />
            <Button label="Offline scenarios" variant="secondary" onPress={() => navigation.push({ name: 'scenarios' })} style={styles.flex} />
          </View>
        </Card>
      ) : null}

      <Card style={styles.disclaimer}>
        <AppText variant="tiny" color={theme.colors.textMuted}>
          AI replies can be wrong, unnatural, or inappropriate. This is conversation practice, not a
          pronunciation or fluency assessment. Your message is sent to the backend you configured.
        </AppText>
      </Card>

      <View style={styles.chat}>
        {messages.map((message, index) => {
          const isUser = message.role === 'user';
          return (
            <View
              key={`${message.role}-${index}`}
              style={[
                styles.bubble,
                isUser
                  ? { alignSelf: 'flex-end', backgroundColor: theme.colors.primary }
                  : { alignSelf: 'flex-start', backgroundColor: theme.colors.surface, borderColor: theme.colors.border, borderWidth: StyleSheet.hairlineWidth },
              ]}
            >
              <AppText
                variant="small"
                color={isUser ? theme.colors.onPrimary : theme.colors.text}
              >
                {message.content}
              </AppText>
              <AppText
                variant="tiny"
                color={isUser ? theme.colors.onPrimary : theme.colors.textSoft}
                style={[styles.bubbleLabel, isUser && { opacity: 0.7 }]}
              >
                {isUser ? 'You' : 'Practice partner'}
              </AppText>
            </View>
          );
        })}
        {sending ? (
          <View style={[styles.bubble, { alignSelf: 'flex-start', backgroundColor: theme.colors.surfaceAlt }]}>
            <AppText variant="small" color={theme.colors.textMuted}>
              Thinking…
            </AppText>
          </View>
        ) : null}
      </View>

      {messages.length <= 1 ? (
        <View style={styles.suggestions}>
          {(SUGGESTIONS.default).map((suggestion) => (
            <Pressable
              key={suggestion}
              onPress={() => send(suggestion)}
              disabled={!aiReady || sending}
              accessibilityRole="button"
              accessibilityLabel={suggestion}
              style={({ pressed }) => [
                styles.suggestion,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: theme.colors.border,
                  opacity: !aiReady ? 0.5 : pressed ? 0.7 : 1,
                },
              ]}
            >
              <AppText variant="small" color={theme.colors.primary}>
                {suggestion}
              </AppText>
            </Pressable>
          ))}
        </View>
      ) : null}

      <TextField
        label="Your message"
        value={input}
        onChangeText={setInput}
        placeholder={aiReady ? 'Write what you would say…' : 'Configure AI to enable this chat'}
        multiline
        minHeight={84}
        editable={aiReady && !sending}
        onSubmitEditing={() => send()}
      />
      <View style={styles.sendRow}>
        <Button
          label={sending ? 'Waiting for reply' : 'Send'}
          icon="send"
          onPress={() => send()}
          loading={sending}
          disabled={!aiReady || !input.trim()}
          style={styles.flex}
        />
        <Button label="Clear" variant="secondary" icon="refresh" onPress={reset} disabled={messages.length <= 1} />
      </View>

      <Button
        label="Practise the offline scenario instead"
        variant="ghost"
        icon="briefcase-outline"
        onPress={() => navigation.push({ name: 'scenarios' })}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  notice: { gap: 9, borderWidth: 1, padding: 14 },
  noticeRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  noticeActions: { flexDirection: 'row', gap: 8 },
  disclaimer: { marginTop: 12, padding: 11 },
  chat: { gap: 9, marginTop: 14 },
  bubble: { maxWidth: '88%', borderRadius: 16, padding: 12, gap: 4 },
  bubbleLabel: { alignSelf: 'flex-end' },
  suggestions: { gap: 7, marginTop: 14 },
  suggestion: { borderWidth: 1, borderRadius: 12, padding: 11 },
  sendRow: { flexDirection: 'row', gap: 9, marginTop: 10 },
});
