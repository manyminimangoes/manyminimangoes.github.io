import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Pressable,
} from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '../../hooks/useAuth';
import { useScreenshots } from '../../hooks/useScreenshots';
import { CATEGORY_META } from '../../types';
import type { CategoryFolder } from '../../types';

function FolderCard({ folder }: { folder: CategoryFolder }) {
  const meta = CATEGORY_META[folder.id];
  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        { borderColor: meta.color + '44' },
        pressed && styles.cardPressed,
      ]}
      onPress={() => router.push(`/category/${folder.id}`)}
    >
      <View style={[styles.cardIcon, { backgroundColor: meta.color + '22' }]}>
        <Text style={styles.cardEmoji}>{folder.emoji}</Text>
      </View>
      <Text style={styles.cardLabel}>{folder.label}</Text>
      <Text style={styles.cardCount}>{folder.count}</Text>
    </Pressable>
  );
}

export default function HomeScreen() {
  const { user, loading: authLoading } = useAuth();
  const { folders, screenshots, loading } = useScreenshots(user?.id ?? null);

  if (authLoading || loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6C63FF" />
      </View>
    );
  }

  const totalSaved = screenshots.length;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Your Vault</Text>
          <Text style={styles.totalCount}>
            {totalSaved} screenshot{totalSaved !== 1 ? 's' : ''} saved
          </Text>
        </View>
        <TouchableOpacity
          style={styles.scanButton}
          onPress={() => router.push('/onboarding/scan')}
        >
          <Text style={styles.scanButtonText}>+ Scan</Text>
        </TouchableOpacity>
      </View>

      {/* Empty state */}
      {folders.length === 0 && (
        <View style={styles.emptyState}>
          <Text style={styles.emptyEmoji}>📭</Text>
          <Text style={styles.emptyTitle}>Your vault is empty</Text>
          <Text style={styles.emptySubtitle}>
            Tap "+ Scan" to scan your screenshot library and start building your vault.
          </Text>
          <TouchableOpacity
            style={styles.emptyCTA}
            onPress={() => router.push('/onboarding/scan')}
          >
            <Text style={styles.emptyCTAText}>Scan now</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Category folders grid */}
      {folders.length > 0 && (
        <FlatList
          data={folders}
          keyExtractor={(f) => f.id}
          numColumns={2}
          columnWrapperStyle={styles.row}
          contentContainerStyle={styles.grid}
          renderItem={({ item }) => <FolderCard folder={item} />}
          showsVerticalScrollIndicator={false}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A0A',
    paddingTop: 60,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#0A0A0A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    marginBottom: 28,
  },
  greeting: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  totalCount: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  scanButton: {
    backgroundColor: '#6C63FF',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  scanButtonText: {
    color: '#FFF',
    fontWeight: '600',
    fontSize: 14,
  },
  grid: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  row: {
    gap: 12,
    marginBottom: 12,
  },
  card: {
    flex: 1,
    backgroundColor: '#161616',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#2A2A2A',
    gap: 10,
  },
  cardPressed: {
    opacity: 0.75,
  },
  cardIcon: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardEmoji: {
    fontSize: 24,
  },
  cardLabel: {
    fontSize: 14,
    color: '#CCC',
    fontWeight: '600',
  },
  cardCount: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 12,
  },
  emptyEmoji: {
    fontSize: 64,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  emptySubtitle: {
    fontSize: 15,
    color: '#666',
    textAlign: 'center',
    lineHeight: 22,
  },
  emptyCTA: {
    backgroundColor: '#6C63FF',
    borderRadius: 14,
    paddingHorizontal: 32,
    paddingVertical: 14,
    marginTop: 8,
  },
  emptyCTAText: {
    color: '#FFF',
    fontWeight: '600',
    fontSize: 15,
  },
});
