/**
 * Speech recognition is optional and requires a development build because
 * expo-speech-recognition contains native code. Expo Go does not include it.
 * This module is loaded lazily so the rest of the app still works without it.
 */

export interface RecognitionHandlers {
  onPartial?: (transcript: string) => void;
  onFinal?: (transcript: string) => void;
  onError?: (message: string) => void;
  onEnd?: () => void;
}

interface NativeModuleLike {
  isRecognitionAvailable?: () => boolean;
  requestPermissionsAsync?: () => Promise<{ granted: boolean; status?: string }>;
  start?: (options: Record<string, unknown>) => void;
  stop?: () => void;
  abort?: () => void;
  addListener?: (eventName: string, listener: (event: unknown) => void) => { remove: () => void };
}

let cachedModule: NativeModuleLike | null | undefined;

function getModule(): NativeModuleLike | null {
  if (cachedModule !== undefined) return cachedModule;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const loaded = require('expo-speech-recognition') as { ExpoSpeechRecognitionModule?: NativeModuleLike };
    cachedModule = loaded.ExpoSpeechRecognitionModule ?? null;
  } catch {
    cachedModule = null;
  }
  return cachedModule;
}

export function isSpeechRecognitionSupported(): boolean {
  const module = getModule();
  if (!module) return false;
  try {
    return module.isRecognitionAvailable ? module.isRecognitionAvailable() : Boolean(module.start);
  } catch {
    return false;
  }
}

export async function requestSpeechPermission(): Promise<boolean> {
  const module = getModule();
  if (!module?.requestPermissionsAsync) return false;
  try {
    const result = await module.requestPermissionsAsync();
    return Boolean(result.granted);
  } catch {
    return false;
  }
}

export interface RecognitionSession {
  stop: () => void;
}

export function startRecognition(handlers: RecognitionHandlers): RecognitionSession {
  const module = getModule();
  if (!module?.start || !module.addListener) {
    handlers.onError?.(
      'Speech recognition is not available in this browser or build.',
    );
    handlers.onEnd?.();
    return { stop: () => undefined };
  }

  const subscriptions: Array<{ remove: () => void }> = [];

  subscriptions.push(
    module.addListener('result', (event) => {
      const data = event as {
        isFinal?: boolean;
        results?: Array<{ transcript?: string }>;
      };
      const transcript = data.results?.[0]?.transcript ?? '';
      if (data.isFinal) handlers.onFinal?.(transcript);
      else handlers.onPartial?.(transcript);
    }),
  );
  subscriptions.push(
    module.addListener('error', (event) => {
      const data = event as { message?: string; error?: string };
      handlers.onError?.(data.message ?? data.error ?? 'Speech recognition stopped unexpectedly.');
    }),
  );
  subscriptions.push(
    module.addListener('end', () => {
      handlers.onEnd?.();
    }),
  );

  try {
    module.start({
      lang: 'en-IN',
      interimResults: true,
      continuous: false,
      maxAlternatives: 1,
      addsPunctuation: true,
      contextualStrings: ['QA', 'Jira', 'regression', 'defect', 'stand-up'],
    });
  } catch (error) {
    handlers.onError?.(error instanceof Error ? error.message : 'Could not start speech recognition.');
    handlers.onEnd?.();
  }

  return {
    stop: () => {
      try {
        module.stop?.();
      } catch {
        // Nothing else to do.
      }
      for (const subscription of subscriptions) subscription.remove();
    },
  };
}
