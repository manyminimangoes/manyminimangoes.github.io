import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useState, useEffect } from 'react';
import {
  collection,
  query,
  where,
  orderBy,
  getDocs,
  addDoc,
  serverTimestamp,
  limit,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useAuth } from '../../hooks/useAuth';
import { useScreenshots } from '../../hooks/useScreenshots';
import { generateDigestSummary } from '../../lib/ai';
import { CATEGORY_META } from '../../types';
import type { Digest, Screenshot } from '../../types';

function CategoryPill({ category, count }: { category: string; count: number }) {
  const meta = CATEGORY_META[category as keyof typeof CATEGORY_META] ?? CATEGORY_META.other;
  return (
    <View style={[pill.container, { backgroundColor: meta.color + '22', borderColor: meta.color + '55' }]}>
      <Text style={pill.emoji}>{meta.emoji}</Text>
      <Text style={[pill.label, { color: meta.color }]}>{meta.label}</Text>
      <Text style={[pill.count, { color: meta.color }]}>{count}</Text>
    </View>
  );
}

const pill = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    gap: 6,
  },
  emoji: { fontSize: 16 },
  label: { fontSize: 13, fontWeight: '600' },
  count: { fontSize: 13, fontWeight: '700', marginLeft: 2 },
});

export default function DigestScreen() {
  const { user, firebaseUser } = useAuth();
  const { screenshots } = useScreenshots(user?.id ?? null);
  const [latestDigest, setLatestDigest] = useState<Digest | null>(null);
  const [generating, setGenerating] = useState(false);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!firebaseUser) return;
    async function fetchLatestDigest() {
      const q = query(
        collection(db, 'digests'),
        where('user_id', '==', firebaseUser!.uid),
        orderBy('generated_at', 'desc'),
        limit(1)
      );
      const snap = await getDocs(q);
      if (!snap.empty) {
        setLatestDigest({ id: snap.docs[0].id, ...snap.docs[0].data() } as Digest);
      }
      setLoaded(true);
    }
    fetchLatestDigest();
  }, [firebaseUser]);

  async function generateDigest() {
    if (!firebaseUser || !user) return;
    setGenerating(true);
    try {
      const sinceDate = user.last_digest_at
        ? new Date(user.last_digest_at)
        : new Date(0);

      const newScreenshots = screenshots.filter(
        (s) => new Date(s.captured_at) > sinceDate && !s.is_sensitive
      );

      if (newScreenshots.length === 0) {
        Alert.alert(
          'Nothing new to digest',
          "You haven't saved any new screenshots since your last digest. Scan more screenshots first!"
        );
        setGenerating(false);
        return;
      }

      // Build breakdown
      const breakdown: Record<string, number> = {};
      for (const s of newScreenshots) {
        breakdown[s.category] = (breakdown[s.category] ?? 0) + 1;
      }

      // Highlights: most frequent categories
      const highlights = Object.entries(breakdown)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([category]) => ({
          category,
          summary:
            newScreenshots
              .filter((s) => s.category === category)
              .slice(0, 1)[0]?.summary ?? '',
        }));

      // Actionable: restaurants and recipes not visited (placeholder logic)
      const actionableItems = newScreenshots
        .filter((s) => s.category === 'restaurant' || s.category === 'recipe')
        .slice(0, 3)
        .map((s) => ({ category: s.category, summary: s.summary }));

      const summaryText = await generateDigestSummary({
        totalScreenshots: newScreenshots.length,
        breakdown,
        highlights,
        actionableItems,
        userName: user.email.split('@')[0],
      });

      const digestRef = await addDoc(collection(db, 'digests'), {
        user_id: firebaseUser.uid,
        generated_at: serverTimestamp(),
        summary_text: summaryText,
        screenshot_ids: newScreenshots.map((s) => s.id),
      });

      setLatestDigest({
        id: digestRef.id,
        user_id: firebaseUser.uid,
        generated_at: new Date().toISOString(),
        summary_text: summaryText,
        screenshot_ids: newScreenshots.map((s) => s.id),
      });
    } catch (err: any) {
      Alert.alert('Error', err.message ?? 'Failed to generate digest');
    } finally {
      setGenerating(false);
    }
  }

  if (!loaded) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#6C63FF" />
      </View>
    );
  }

  const sinceDate = user?.last_digest_at
    ? new Date(user.last_digest_at)
    : new Date(0);

  const newCount = screenshots.filter(
    (s) => new Date(s.captured_at) > sinceDate && !s.is_sensitive
  ).length;

  // Breakdown for display
  const breakdown: Record<string, number> = {};
  for (const s of screenshots) {
    if (!s.is_sensitive) {
      breakdown[s.category] = (breakdown[s.category] ?? 0) + 1;
    }
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text style={styles.title}>Digest ✨</Text>
      <Text style={styles.subtitle}>
        Your Spotify Wrapped, but for screenshots.
      </Text>

      {/* Stats card */}
      <View style={styles.statsCard}>
        <View style={styles.statRow}>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{screenshots.filter(s => !s.is_sensitive).length}</Text>
            <Text style={styles.statLabel}>Total saved</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text style={styles.statValue}>{newCount}</Text>
            <Text style={styles.statLabel}>Since last digest</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.stat}>
            <Text style={styles.statValue}>{Object.keys(breakdown).length}</Text>
            <Text style={styles.statLabel}>Categories</Text>
          </View>
        </View>
      </View>

      {/* Category breakdown */}
      <Text style={styles.sectionLabel}>Breakdown</Text>
      <View style={styles.pills}>
        {Object.entries(breakdown)
          .sort((a, b) => b[1] - a[1])
          .map(([cat, count]) => (
            <CategoryPill key={cat} category={cat} count={count} />
          ))}
      </View>

      {/* Latest digest summary */}
      {latestDigest ? (
        <View style={styles.digestCard}>
          <Text style={styles.digestCardLabel}>
            Latest digest — {new Date(latestDigest.generated_at).toLocaleDateString()}
          </Text>
          <Text style={styles.digestText}>{latestDigest.summary_text}</Text>
        </View>
      ) : (
        <View style={styles.noDigestCard}>
          <Text style={styles.noDigestEmoji}>📖</Text>
          <Text style={styles.noDigestTitle}>No digest yet</Text>
          <Text style={styles.noDigestSubtitle}>
            Generate your first digest to get a warm, witty summary of everything you've saved.
          </Text>
        </View>
      )}

      {/* Generate button */}
      <TouchableOpacity
        style={[styles.generateButton, generating && styles.generateButtonDisabled]}
        onPress={generateDigest}
        disabled={generating}
      >
        {generating ? (
          <View style={styles.generateButtonInner}>
            <ActivityIndicator color="#FFF" size="small" />
            <Text style={styles.generateButtonText}>Writing your story...</Text>
          </View>
        ) : (
          <Text style={styles.generateButtonText}>
            {latestDigest ? 'Regenerate digest' : 'Generate my digest'}
          </Text>
        )}
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0A' },
  content: { paddingTop: 60, paddingHorizontal: 24, paddingBottom: 48, gap: 20 },
  center: { flex: 1, backgroundColor: '#0A0A0A', alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 28, fontWeight: '700', color: '#FFF' },
  subtitle: { fontSize: 15, color: '#666', marginTop: -8 },
  statsCard: {
    backgroundColor: '#161616',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  statRow: { flexDirection: 'row', alignItems: 'center' },
  stat: { flex: 1, alignItems: 'center', gap: 4 },
  statValue: { fontSize: 28, fontWeight: '700', color: '#FFF' },
  statLabel: { fontSize: 11, color: '#666', textAlign: 'center' },
  statDivider: { width: 1, height: 40, backgroundColor: '#2A2A2A' },
  sectionLabel: { fontSize: 13, color: '#555', fontWeight: '600', textTransform: 'uppercase', letterSpacing: 1 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  digestCard: {
    backgroundColor: '#111',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: '#6C63FF33',
    gap: 12,
  },
  digestCardLabel: { fontSize: 12, color: '#6C63FF', fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.8 },
  digestText: { fontSize: 15, color: '#DDD', lineHeight: 26 },
  noDigestCard: {
    backgroundColor: '#161616',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  noDigestEmoji: { fontSize: 48 },
  noDigestTitle: { fontSize: 18, fontWeight: '700', color: '#FFF' },
  noDigestSubtitle: { fontSize: 14, color: '#666', textAlign: 'center', lineHeight: 20 },
  generateButton: {
    backgroundColor: '#6C63FF',
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
  },
  generateButtonDisabled: { opacity: 0.6 },
  generateButtonInner: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  generateButtonText: { color: '#FFF', fontSize: 16, fontWeight: '600' },
});
