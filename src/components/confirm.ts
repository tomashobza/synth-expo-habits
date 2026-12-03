import { Alert, Platform } from 'react-native';

/** Asks the user to confirm a destructive action. Resolves true if confirmed. */
export function confirm(title: string, message: string, labels: { confirm: string; cancel: string }): Promise<boolean> {
  // note: react-native-web implements Alert.alert as a no-op, so use the browser dialog there
  if (Platform.OS === 'web') return Promise.resolve(globalThis.confirm?.(`${title}\n\n${message}`) ?? false);
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: labels.cancel, style: 'cancel', onPress: () => resolve(false) },
        { text: labels.confirm, style: 'destructive', onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}
