import * as Speech from 'expo-speech';

export async function speakEnglish(text: string, rate = 0.88): Promise<void> {
  await Speech.stop();
  return new Promise((resolve) => {
    Speech.speak(text, {
      language: 'en-IN',
      rate,
      pitch: 1,
      onDone: () => resolve(),
      onStopped: () => resolve(),
      onError: () => resolve(),
    });
  });
}

export async function stopSpeaking(): Promise<void> {
  await Speech.stop();
}

export async function isSpeaking(): Promise<boolean> {
  return Speech.isSpeakingAsync();
}
