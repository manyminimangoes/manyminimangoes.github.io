import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from './firebase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export type DigestCadence = '3days' | 'weekly' | 'monthly';

export async function registerForPushNotifications(): Promise<string | null> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('digest', {
      name: 'Digest',
      importance: Notifications.AndroidImportance.DEFAULT,
    });
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    return null;
  }

  const token = await Notifications.getExpoPushTokenAsync();
  return token.data;
}

export async function scheduleDigestNotification(
  cadence: DigestCadence
): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();

  const intervalSeconds: Record<DigestCadence, number> = {
    '3days': 3 * 24 * 60 * 60,
    weekly: 7 * 24 * 60 * 60,
    monthly: 30 * 24 * 60 * 60,
  };

  const cadenceLabels: Record<DigestCadence, string> = {
    '3days': 'every 3 days',
    weekly: 'weekly',
    monthly: 'monthly',
  };

  await Notifications.scheduleNotificationAsync({
    content: {
      title: "Your Vault digest is ready ✨",
      body: `See what you've been saving — your ${cadenceLabels[cadence]} recap is here.`,
      data: { screen: 'digest' },
    },
    trigger: {
      seconds: intervalSeconds[cadence],
      repeats: true,
    },
  });
}

export async function savePushToken(userId: string, token: string): Promise<void> {
  await updateDoc(doc(db, 'users', userId), { pushToken: token });
}
