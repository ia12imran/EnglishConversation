import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { initializeDatabase, isUsingMemoryFallback } from '../db/database';
import { getSettings, saveSettings } from '../db/settingsRepo';
import type { AppSettings } from '../types';
import { DEFAULT_SETTINGS } from '../constants';
import { ThemeProvider, useTheme } from '../theme/ThemeProvider';
import { AppText } from '../components/AppText';
import { Button } from '../components/Button';

interface AppSettingsContextValue {
  settings: AppSettings;
  updateSettings: (partial: Partial<AppSettings>) => Promise<void>;
  reloadSettings: () => Promise<void>;
}

const AppSettingsContext = createContext<AppSettingsContextValue | null>(null);

export function useAppSettings(): AppSettingsContextValue {
  const context = useContext(AppSettingsContext);
  if (!context) throw new Error('useAppSettings must be used inside AppProvider');
  return context;
}

function MemoryFallbackNotice() {
  const theme = useTheme();
  return (
    <View
      style={[
        styles.fallback,
        { backgroundColor: theme.colors.warningSoft, borderColor: theme.colors.warning },
      ]}
    >
      <Ionicons name="warning-outline" size={15} color={theme.colors.warning} />
      <AppText variant="tiny" color={theme.colors.warning} style={styles.fallbackText}>
        Offline database is locked in another tab. Running in memory for this session; changes here
        won’t be saved. Close other copies and reload to persist.
      </AppText>
    </View>
  );
}

function LoadingOrError({
  error,
  onRetry,
}: {
  error: string | null;
  onRetry: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={[styles.loading, { backgroundColor: theme.colors.background }]}>
      <View style={[styles.logo, { backgroundColor: theme.colors.primarySoft }]}>
        <Ionicons name={error ? 'alert-circle-outline' : 'chatbubbles'} size={30} color={theme.colors.primary} />
      </View>
      <AppText variant="heading">{error ? 'Could not open the database' : 'Preparing your vocabulary'}</AppText>
      {error ? (
        <>
          <AppText variant="small" color={theme.colors.danger} align="center" style={styles.error}>
            {error}
          </AppText>
          <Button label="Try again" onPress={onRetry} icon="refresh" />
        </>
      ) : (
        <>
          <ActivityIndicator color={theme.colors.primary} />
          <AppText variant="small" color={theme.colors.textMuted} align="center">
            Loading your offline lessons and progress…
          </AppText>
        </>
      )}
    </View>
  );
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    setReady(false);
    (async () => {
      await initializeDatabase();
      const loaded = await getSettings();
      if (!cancelled) {
        setSettings(loaded);
        setReady(true);
      }
    })().catch((err: unknown) => {
      if (!cancelled) {
        setError(err instanceof Error ? err.message : 'Database initialization failed.');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const updateSettings = useCallback(async (partial: Partial<AppSettings>) => {
    await saveSettings(partial);
    setSettings((current) => ({ ...current, ...partial }));
  }, []);

  const reloadSettings = useCallback(async () => {
    setSettings(await getSettings());
  }, []);

  return (
    <AppSettingsContext.Provider value={{ settings, updateSettings, reloadSettings }}>
      <ThemeProvider preference={settings.theme}>
        {ready ? (
          <View style={styles.root}>
            {isUsingMemoryFallback() ? <MemoryFallbackNotice /> : null}
            {children}
          </View>
        ) : (
          <LoadingOrError error={error} onRetry={() => setAttempt((value) => value + 1)} />
        )}
      </ThemeProvider>
    </AppSettingsContext.Provider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  fallback: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
  },
  fallbackText: { flex: 1 },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 14,
  },
  logo: {
    width: 68,
    height: 68,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  error: {
    maxWidth: 340,
    marginBottom: 6,
  },
});
