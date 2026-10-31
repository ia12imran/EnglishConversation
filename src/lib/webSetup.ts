import { Alert, Platform } from 'react-native';

interface WebAlertButton {
  text?: string;
  onPress?: () => void;
  style?: 'default' | 'cancel' | 'destructive';
}

/**
 * react-native-web renders Alert as a no-op. Wire it to the browser dialogs so
 * confirmations (delete, reset, leave session) still work in the web build.
 */
function installWebAlert(): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;

  const webAlert = (title: string, message?: string, buttons?: WebAlertButton[]): void => {
    const text = [title, message].filter(Boolean).join('\n\n');

    if (!buttons || buttons.length === 0) {
      window.alert(text);
      return;
    }

    const cancelButton = buttons.find((button) => button.style === 'cancel');
    const confirmButton = buttons.find((button) => button.style !== 'cancel') ?? buttons[0];

    if (buttons.length <= 2) {
      if (window.confirm(text)) confirmButton.onPress?.();
      else cancelButton?.onPress?.();
      return;
    }

    // Three or more choices cannot be represented by window.confirm. Show the
    // message and take the primary (first non-cancel) action.
    window.alert(text);
    confirmButton.onPress?.();
  };

  Alert.alert = webAlert as typeof Alert.alert;
}

installWebAlert();

export {};
