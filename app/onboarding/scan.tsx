import { useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { router } from 'expo-router';
import * as MediaLibrary from 'expo-media-library';
import {
  collection,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { ref, uploadString, getDownloadURL } from 'firebase/storage';
import { auth, db, storage } from '../../lib/firebase';
import { categorizeScreenshot } from '../../lib/ai';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('screen');

type ScanScope = '30days' | 'all';

interface ScanProgress {
  total: number;
  processed: number;
  currentLabel: string;
}

function isScreenshot(asset: MediaLibrary.Asset): boolean {
  // Screenshots match device screen resolution (within a small tolerance)
  const tolerance = 10;
  const wMatch = Math.abs(asset.width - SCREEN_W) < tolerance;
  const hMatch = Math.abs(asset.height - SCREEN_H) < tolerance;
  // Also check orientation flip (landscape screenshot on portrait device, etc.)
  const wMatchFlip = Math.abs(asset.width - SCREEN_H) < tolerance;
  const hMatchFlip = Math.abs(asset.height - SCREEN_W) < tolerance;
  return (wMatch && hMatch) || (wMatchFlip && hMatchFlip);
}

export default function ScanScreen() {
  const [permissionStatus, setPermissionStatus] =
    useState<MediaLibrary.PermissionStatus | null>(null);
  const [scopeChosen, setScopeChosen] = useState<ScanScope | null>(null);
  const [scanning, setScanning] = useState(false);
  const [progress, setProgress] = useState<ScanProgress | null>(null);
  const [done, setDone] = useState(false);

  async function requestPermission() {
    const { status, accessPrivileges } =
      await MediaLibrary.requestPermissionsAsync();
    setPermissionStatus(status);
    if (status === 'denied') {
      Alert.alert(
        'Permission needed',
        'Vaultd needs photo access to scan your screenshots. You can enable it in Settings > Vaultd > Photos.',
        [{ text: 'OK' }]
      );
    }
  }

  const runScan = useCallback(
    async (scope: ScanScope) => {
      if (!auth.currentUser) return;
      setScanning(true);
      setScopeChosen(scope);

      const userId = auth.currentUser.uid;
      const after30Days = Date.now() - 30 * 24 * 60 * 60 * 1000;

      let allAssets: MediaLibrary.Asset[] = [];
      let hasNextPage = true;
      let after: string | undefined;

      // Paginate through media library
      while (hasNextPage) {
        const result = await MediaLibrary.getAssetsAsync({
          mediaType: 'photo',
          sortBy: [MediaLibrary.SortBy.creationTime],
          first: 100,
          after,
          ...(scope === '30days' ? { createdAfter: after30Days } : {}),
        });

        const screenshots = result.assets.filter(isScreenshot);
        allAssets = [...allAssets, ...screenshots];
        hasNextPage = result.hasNextPage;
        after = result.endCursor;
      }

      setProgress({ total: allAssets.length, processed: 0, currentLabel: 'Starting...' });

      let processed = 0;
      for (const asset of allAssets) {
        try {
          // Get asset info with local URI
          const assetInfo = await MediaLibrary.getAssetInfoAsync(asset);
          const localUri = assetInfo.localUri ?? assetInfo.uri;

          // Convert to base64 for AI
          const response = await fetch(localUri);
          const blob = await response.blob();
          const base64 = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
              const result = reader.result as string;
              resolve(result.split(',')[1]); // strip data: prefix
            };
            reader.onerror = reject;
            reader.readAsDataURL(blob);
          });

          // Categorize with AI
          const categorization = await categorizeScreenshot(base64);

          // Upload to Firebase Storage
          const storageRef = ref(storage, `screenshots/${userId}/${asset.id}.jpg`);
          await uploadString(storageRef, base64, 'base64', {
            contentType: 'image/jpeg',
          });
          const imageUrl = await getDownloadURL(storageRef);

          // Save to Firestore
          const category =
            categorization.confidence < 0.6 ? 'uncategorized' : categorization.category;

          await addDoc(collection(db, 'screenshots'), {
            user_id: userId,
            image_url: imageUrl,
            captured_at: new Date(asset.creationTime).toISOString(),
            category,
            confidence: categorization.confidence,
            summary: categorization.summary,
            extracted_text: categorization.extracted_text,
            place_name: categorization.place_name,
            is_sensitive: categorization.is_sensitive,
          });

          processed += 1;
          setProgress({
            total: allAssets.length,
            processed,
            currentLabel: categorization.summary.slice(0, 40),
          });
        } catch {
          // Skip individual failures silently — don't block the whole scan
          processed += 1;
          setProgress((p) =>
            p ? { ...p, processed } : null
          );
        }
      }

      setScanning(false);
      setDone(true);
    },
    []
  );

  if (done) {
    return (
      <View style={styles.container}>
        <View style={styles.center}>
          <Text style={styles.doneEmoji}>🎉</Text>
          <Text style={styles.doneTitle}>Vault is ready!</Text>
          <Text style={styles.doneSubtitle}>
            {progress?.total ?? 0} screenshots organized and waiting for you.
          </Text>
          <TouchableOpacity
            style={styles.button}
            onPress={() => router.replace('/(tabs)')}
          >
            <Text style={styles.buttonText}>Open my Vault</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  if (scanning) {
    const pct = progress
      ? Math.round((progress.processed / Math.max(progress.total, 1)) * 100)
      : 0;
    return (
      <View style={styles.container}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#6C63FF" />
          <Text style={styles.scanningTitle}>Scanning your vault...</Text>
          <Text style={styles.scanningSubtitle}>{progress?.currentLabel}</Text>
          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { width: `${pct}%` }]} />
          </View>
          <Text style={styles.progressText}>
            {progress?.processed ?? 0} / {progress?.total ?? 0} screenshots
          </Text>
        </View>
      </View>
    );
  }

  if (permissionStatus === null) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.eyebrow}>Step 2 of 2</Text>
          <Text style={styles.title}>Let's find your screenshots</Text>
          <Text style={styles.subtitle}>
            Vaultd needs access to your photo library to scan, categorize, and organize your screenshots. We never share your photos.
          </Text>
        </View>
        <View style={styles.featureList}>
          {[
            ['🔒', 'Your photos stay private'],
            ['🤖', 'AI categorizes each screenshot'],
            ['🗂️', 'Auto-sorted into folders'],
            ['🗺️', 'Places extracted from screenshots'],
          ].map(([emoji, text]) => (
            <View key={text} style={styles.feature}>
              <Text style={styles.featureEmoji}>{emoji}</Text>
              <Text style={styles.featureText}>{text}</Text>
            </View>
          ))}
        </View>
        <TouchableOpacity style={styles.button} onPress={requestPermission}>
          <Text style={styles.buttonText}>Allow Photo Access</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (permissionStatus === 'denied') {
    return (
      <View style={styles.container}>
        <View style={styles.center}>
          <Text style={styles.doneEmoji}>📷</Text>
          <Text style={styles.doneTitle}>Photo access needed</Text>
          <Text style={styles.doneSubtitle}>
            Open Settings and allow photo access for Vaultd to scan your screenshots.
          </Text>
          <TouchableOpacity
            style={styles.button}
            onPress={() => router.replace('/(tabs)')}
          >
            <Text style={styles.buttonText}>Skip for now</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  // Permission granted — choose scan scope
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>Step 2 of 2</Text>
        <Text style={styles.title}>How far back should we scan?</Text>
        <Text style={styles.subtitle}>
          We'll find all screenshots in your photo library and organize them for you.
        </Text>
      </View>

      <View style={styles.scopeOptions}>
        <TouchableOpacity
          style={styles.scopeCard}
          onPress={() => runScan('30days')}
          activeOpacity={0.8}
        >
          <Text style={styles.scopeEmoji}>⚡</Text>
          <Text style={styles.scopeLabel}>Last 30 days</Text>
          <Text style={styles.scopeDescription}>
            Quick scan of recent screenshots — great for getting started.
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.scopeCard}
          onPress={() => runScan('all')}
          activeOpacity={0.8}
        >
          <Text style={styles.scopeEmoji}>📚</Text>
          <Text style={styles.scopeLabel}>Scan everything</Text>
          <Text style={styles.scopeDescription}>
            Full library scan. Takes longer but catches all your saved screenshots.
          </Text>
        </TouchableOpacity>
      </View>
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
  featureList: {
    flex: 1,
    gap: 16,
    justifyContent: 'center',
  },
  feature: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  featureEmoji: {
    fontSize: 24,
    width: 36,
  },
  featureText: {
    fontSize: 16,
    color: '#CCC',
  },
  button: {
    backgroundColor: '#6C63FF',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 24,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  scopeOptions: {
    flex: 1,
    gap: 16,
    justifyContent: 'center',
  },
  scopeCard: {
    backgroundColor: '#1A1A1A',
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: '#2A2A2A',
  },
  scopeEmoji: {
    fontSize: 36,
    marginBottom: 12,
  },
  scopeLabel: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 6,
  },
  scopeDescription: {
    fontSize: 14,
    color: '#888',
    lineHeight: 20,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  doneEmoji: {
    fontSize: 72,
  },
  doneTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  doneSubtitle: {
    fontSize: 15,
    color: '#888',
    textAlign: 'center',
    lineHeight: 22,
    paddingHorizontal: 20,
  },
  scanningTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#FFFFFF',
    marginTop: 20,
  },
  scanningSubtitle: {
    fontSize: 13,
    color: '#888',
    textAlign: 'center',
  },
  progressBar: {
    width: '80%',
    height: 6,
    backgroundColor: '#2A2A2A',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#6C63FF',
    borderRadius: 3,
  },
  progressText: {
    fontSize: 13,
    color: '#666',
  },
});
