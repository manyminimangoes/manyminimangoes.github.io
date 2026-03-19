import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { useState } from 'react';
import { router } from 'expo-router';
import { signOut } from 'firebase/auth';
import { doc, updateDoc } from 'firebase/firestore';
import { auth, db } from '../../lib/firebase';
import { scheduleDigestNotification } from '../../lib/notifications';
import { useAuth } from '../../hooks/useAuth';
import type { DigestCadence } from '../../types';

const CADENCE_OPTIONS: Array<{ id: DigestCadence; label: string; emoji: string }> = [
  { id: '3days', label: 'Every 3 days', emoji: '⚡' },
  { id: 'weekly', label: 'Weekly', emoji: '📅' },
  { id: 'monthly', label: 'Monthly', emoji: '🌕' },
];

export default function SettingsScreen() {
  const { user } = useAuth();
  const [saving, setSaving] = useState(false);
  const [selectedCadence, setSelectedCadence] = useState<DigestCadence | null>(
    user?.cadence ?? null
  );

  async function handleSaveCadence(cadence: DigestCadence) {
    if (!auth.currentUser) return;
    setSaving(true);
    setSelectedCadence(cadence);
    try {
      await updateDoc(doc(db, 'users', auth.currentUser.uid), { cadence });
      await scheduleDigestNotification(cadence);
    } catch (err: any) {
      Alert.alert('Error', err.message ?? 'Failed to save');
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    Alert.alert('Sign out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          await signOut(auth);
          router.replace('/sign-in');
        },
      },
    ]);
  }

  async function handleRescan() {
    router.push('/onboarding/scan');
  }

  const currentCadence = selectedCadence ?? user?.cadence;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Settings</Text>

      {/* Account section */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Account</Text>
        <View style={styles.card}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Email</Text>
            <Text style={styles.infoValue}>{user?.email ?? '—'}</Text>
          </View>
        </View>
      </View>

      {/* Digest cadence */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Digest cadence</Text>
        <View style={styles.card}>
          {CADENCE_OPTIONS.map((opt, i) => (
            <View key={opt.id}>
              <TouchableOpacity
                style={styles.cadenceRow}
                onPress={() => handleSaveCadence(opt.id)}
                disabled={saving}
              >
                <Text style={styles.cadenceEmoji}>{opt.emoji}</Text>
                <Text style={styles.cadenceLabel}>{opt.label}</Text>
                {saving && currentCadence === opt.id ? (
                  <ActivityIndicator size="small" color="#6C63FF" />
                ) : (
                  <View
                    style={[
                      styles.radio,
                      currentCadence === opt.id && styles.radioSelected,
                    ]}
                  >
                    {currentCadence === opt.id && (
                      <View style={styles.radioDot} />
                    )}
                  </View>
                )}
              </TouchableOpacity>
              {i < CADENCE_OPTIONS.length - 1 && (
                <View style={styles.divider} />
              )}
            </View>
          ))}
        </View>
      </View>

      {/* Actions */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>Library</Text>
        <View style={styles.card}>
          <TouchableOpacity style={styles.actionRow} onPress={handleRescan}>
            <Text style={styles.actionEmoji}>🔄</Text>
            <Text style={styles.actionLabel}>Rescan photo library</Text>
            <Text style={styles.actionChevron}>›</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* About */}
      <View style={styles.section}>
        <Text style={styles.sectionLabel}>About</Text>
        <View style={styles.card}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Version</Text>
            <Text style={styles.infoValue}>1.0.0</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>AI model</Text>
            <Text style={styles.infoValue}>Claude claude-opus-4-6</Text>
          </View>
        </View>
      </View>

      {/* Sign out */}
      <TouchableOpacity style={styles.signOutButton} onPress={handleSignOut}>
        <Text style={styles.signOutText}>Sign out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0A' },
  content: { paddingTop: 60, paddingHorizontal: 24, paddingBottom: 48, gap: 24 },
  title: { fontSize: 28, fontWeight: '700', color: '#FFF' },
  section: { gap: 10 },
  sectionLabel: {
    fontSize: 12,
    color: '#555',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
    paddingLeft: 4,
  },
  card: {
    backgroundColor: '#161616',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    overflow: 'hidden',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  infoLabel: { fontSize: 15, color: '#CCC' },
  infoValue: { fontSize: 15, color: '#666' },
  cadenceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  cadenceEmoji: { fontSize: 20, width: 28 },
  cadenceLabel: { flex: 1, fontSize: 15, color: '#CCC' },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#444',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioSelected: { borderColor: '#6C63FF' },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#6C63FF' },
  divider: { height: 1, backgroundColor: '#1E1E1E', marginHorizontal: 16 },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
  },
  actionEmoji: { fontSize: 20, width: 28 },
  actionLabel: { flex: 1, fontSize: 15, color: '#CCC' },
  actionChevron: { fontSize: 18, color: '#444' },
  signOutButton: {
    backgroundColor: '#1A0A0A',
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FF6B6B44',
  },
  signOutText: { color: '#FF6B6B', fontSize: 16, fontWeight: '600' },
});
