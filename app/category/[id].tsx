import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
  Modal,
  ScrollView,
  Pressable,
} from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, router } from 'expo-router';
import { useState } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useScreenshots } from '../../hooks/useScreenshots';
import { CATEGORY_META } from '../../types';
import type { Screenshot, ScreenshotCategory } from '../../types';

const { width } = Dimensions.get('window');
const IMG_SIZE = (width - 4) / 3;

function ScreenshotModal({
  item,
  onClose,
}: {
  item: Screenshot;
  onClose: () => void;
}) {
  return (
    <Modal visible animationType="slide" onRequestClose={onClose}>
      <View style={modal.container}>
        <TouchableOpacity style={modal.closeBtn} onPress={onClose}>
          <Text style={modal.closeBtnText}>✕</Text>
        </TouchableOpacity>
        <Image
          source={{ uri: item.image_url }}
          style={modal.image}
          contentFit="contain"
        />
        <ScrollView style={modal.info} contentContainerStyle={modal.infoContent}>
          <Text style={modal.category}>
            {CATEGORY_META[item.category]?.emoji}{' '}
            {CATEGORY_META[item.category]?.label}
          </Text>
          <Text style={modal.summary}>{item.summary}</Text>
          {item.place_name && (
            <Text style={modal.meta}>📍 {item.place_name}</Text>
          )}
          {item.extracted_text ? (
            <Text style={modal.extractedText}>{item.extracted_text}</Text>
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
}

export default function CategoryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { byCategory, loading } = useScreenshots(user?.id ?? null);
  const [selected, setSelected] = useState<Screenshot | null>(null);

  const categoryId = id as ScreenshotCategory | 'uncategorized';
  const meta = CATEGORY_META[categoryId];
  const items = byCategory(categoryId);

  if (loading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#6C63FF" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Text style={styles.backBtnText}>←</Text>
        </TouchableOpacity>
        <View style={styles.titleGroup}>
          <Text style={styles.emoji}>{meta?.emoji}</Text>
          <Text style={styles.title}>{meta?.label}</Text>
        </View>
        <Text style={styles.count}>{items.length}</Text>
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyEmoji}>🕳️</Text>
          <Text style={styles.emptyText}>Nothing here yet</Text>
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          numColumns={3}
          renderItem={({ item }) => (
            <Pressable onPress={() => setSelected(item)}>
              <Image
                source={{ uri: item.image_url }}
                style={styles.thumbnail}
                contentFit="cover"
              />
            </Pressable>
          )}
          showsVerticalScrollIndicator={false}
        />
      )}

      {selected && (
        <ScreenshotModal item={selected} onClose={() => setSelected(null)} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0A', paddingTop: 60 },
  loading: {
    flex: 1,
    backgroundColor: '#0A0A0A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
    gap: 12,
  },
  backBtn: { padding: 4 },
  backBtnText: { color: '#FFF', fontSize: 22 },
  titleGroup: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  emoji: { fontSize: 22 },
  title: { fontSize: 20, fontWeight: '700', color: '#FFF' },
  count: { fontSize: 14, color: '#666' },
  thumbnail: { width: IMG_SIZE, height: IMG_SIZE, margin: 0.5 },
  emptyState: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  emptyEmoji: { fontSize: 56 },
  emptyText: { fontSize: 16, color: '#555' },
});

const modal = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A0A',
  },
  closeBtn: {
    position: 'absolute',
    top: 56,
    right: 20,
    zIndex: 10,
    backgroundColor: '#333',
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnText: { color: '#FFF', fontSize: 16 },
  image: {
    width: '100%',
    height: '55%',
    marginTop: 40,
  },
  info: { flex: 1, padding: 20 },
  infoContent: { gap: 8, paddingBottom: 40 },
  category: { fontSize: 14, color: '#6C63FF', fontWeight: '600' },
  summary: { fontSize: 16, color: '#EEE', lineHeight: 24 },
  meta: { fontSize: 14, color: '#888' },
  extractedText: {
    fontSize: 13,
    color: '#555',
    fontStyle: 'italic',
    lineHeight: 20,
  },
});
