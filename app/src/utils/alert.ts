/**
 * Alert.alert does nothing in react-native-web, so on the web build messages
 * and their buttons go through the browser's own dialogs instead.
 */

import { Alert, AlertButton, Platform } from 'react-native';

export function showAlert(title: string, message?: string, buttons?: AlertButton[]) {
  if (Platform.OS !== 'web') {
    Alert.alert(title, message, buttons);
    return;
  }

  const text = message ? `${title}\n\n${message}` : title;

  if (buttons && buttons.length > 1) {
    const [action, dismiss] = buttons;
    const chosen = window.confirm(`${text}\n\n${action.text}?`) ? action : dismiss;
    chosen.onPress?.();
    return;
  }

  window.alert(text);
  buttons?.[0]?.onPress?.();
}
