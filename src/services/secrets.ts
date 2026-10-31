import * as SecureStore from 'expo-secure-store';

const AI_TOKEN_KEY = 'office_english_ai_token';

export async function getAiToken(): Promise<string> {
  try {
    return (await SecureStore.getItemAsync(AI_TOKEN_KEY)) ?? '';
  } catch {
    return '';
  }
}

export async function setAiToken(token: string): Promise<void> {
  if (!token.trim()) {
    await SecureStore.deleteItemAsync(AI_TOKEN_KEY);
    return;
  }
  await SecureStore.setItemAsync(AI_TOKEN_KEY, token.trim(), {
    keychainAccessible: SecureStore.WHEN_UNLOCKED,
  });
}

export async function clearAiToken(): Promise<void> {
  await SecureStore.deleteItemAsync(AI_TOKEN_KEY);
}
