import { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { router } from 'expo-router';
import { doc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../../lib/firebase';
import {
  registerForPushNotifications,
  scheduleDigestNotification,
  savePushToken,
} from '../../lib/notifications';
import type { DigestCadence } from '../../types';

const CADENCE_OPTIONS: Array<{
  id: DigestCadence;
  label: string;
  description: string;
  emoji: string;
}> = [
  {
    id: '3days',
    label: 'Every 3 days',
    description: 'A quick refresh mid-week',
    emoji: '⚡',
  },
  {
    id: 'weekly',
    label: 'Weekly',
    description: 'A Sunday-style recap',
    emoji: '📅',
  },
  {
    id: 'monthly',
    label: 'Monthly',
    description: 'The big picture view',
    emoji: '🌕',
  },
];

export default function PreferencesScreen() {
  const [selected, setSelected] = useState<DigestCadence | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleContinue() {
    if (!selected || !auth.currentUser) return;
    setLoading(true);
    try {
      // Save cadence to Firestore
      await updateDoc(doc(db, 'users', auth.currentUser.uid), {
        cadence: selected,
      });

      // Request push notification permission and schedule
      const token = await registerForPushNotifications();
      if (token) {
        await savePushToken(auth.currentUser.uid, token);
        await scheduleDigestNotification(selected);
      }

      router.replace('/onboarding/scan');
    } catch (err: any) {
      Alert.alert('Error', err.message ?? 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>Step 1 of 2</Text>
        <Text style={styles.title}>How often do you want your digest?</Text>
        <Text style={styles.subtitle}>
          We'll send you a Wrapped-style recap on this cadence. You can always change it later.
        </Text>
      </View>

      <View style={styles.options}>
        {CADENCE_OPTIONS.map((opt) => (
          <TouchableOpacity
            key={opt.id}
            style={[styles.option, selected === opt.id && styles.optionSelected]}
            onPress={() => setSelected(opt.id)}
            activeOpacity={0.7}
          >
            <Text style={styles.optionEmoji}>{opt.emoji}</Text>
            <View style={styles.optionText}>
              <Text
                style={[
                  styles.optionLabel,
                  selected === opt.id && styles.optionLabelSelected,
                ]}
              >
                {opt.label}
              </Text>
              <Text style={styles.optionDescription}>{opt.description}</Text>
            </View>
            <View
              style={[
                styles.radio,
                selected === opt.id && styles.radioSelected,
              ]}
            >
              {selected === opt.id && <View style={styles.radioDot} />}
            </View>
          </TouchableOpacity>
        ))}
      </View>

      <TouchableOpacity
        style={[
          styles.button,
          (!selected || loading) && styles.buttonDisabled,
        ]}
        onPress={handleContinue}
        disabled={!selected || loading}
      >
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>Continue</Text>
        )}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A0A',
    paddingHorizontal: 24,
    paddingTop: 80,
    paddingBottom: 48,
  },
  header: {
    marginBottom: 40,
  },
  eyebrow: {
    fontSize: 13,
    color: '#6C63FF',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1.2,
    marginBottom: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
    lineHeight: 36,
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 15,
    color: '#888',
    lineHeight: 22,
  },
  options: {
    flex: 1,
    gap: 12,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 18,
    borderWidth: 2,
    borderColor: 'transparent',
    gap: 14,
  },
  optionSelected: {
    borderColor: '#6C63FF',
    backgroundColor: '#1A1A2A',
  },
  optionEmoji: {
    fontSize: 28,
  },
  optionText: {
    flex: 1,
  },
  optionLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#CCC',
    marginBottom: 3,
  },
  optionLabelSelected: {
    color: '#FFFFFF',
  },
  optionDescription: {
    fontSize: 13,
    color: '#666',
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: {
    borderColor: '#6C63FF',
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#6C63FF',
  },
  button: {
    backgroundColor: '#6C63FF',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 24,
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
});
