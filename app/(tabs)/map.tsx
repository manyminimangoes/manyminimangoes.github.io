import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Linking,
  Alert,
} from 'react-native';
import MapView, { Marker, Callout } from 'react-native-maps';
import { useState, useRef } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { useScreenshots } from '../../hooks/useScreenshots';
import type { Screenshot } from '../../types';
import { CATEGORY_META } from '../../types';

const GOOGLE_MAPS_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY ?? '';

interface PlaceMarker {
  screenshot: Screenshot;
  latitude: number;
  longitude: number;
}

async function geocodePlace(placeName: string): Promise<{ lat: number; lng: number } | null> {
  if (!GOOGLE_MAPS_KEY) return null;
  try {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(placeName)}&key=${GOOGLE_MAPS_KEY}`;
    const res = await fetch(url);
    const data = await res.json();
    if (data.results?.[0]?.geometry?.location) {
      return data.results[0].geometry.location;
    }
  } catch {}
  return null;
}

export default function MapScreen() {
  const { user } = useAuth();
  const { placedScreenshots, loading } = useScreenshots(user?.id ?? null);
  const [markers, setMarkers] = useState<PlaceMarker[]>([]);
  const [geocoding, setGeocoding] = useState(false);
  const [geocodingDone, setGeocodingDone] = useState(false);
  const mapRef = useRef<MapView>(null);

  async function loadMarkers() {
    setGeocoding(true);
    const results: PlaceMarker[] = [];
    for (const ss of placedScreenshots) {
      if (!ss.place_name) continue;
      const coords = await geocodePlace(ss.place_name);
      if (coords) {
        results.push({
          screenshot: ss,
          latitude: coords.lat,
          longitude: coords.lng,
        });
      }
    }
    setMarkers(results);
    setGeocoding(false);
    setGeocodingDone(true);
  }

  function openInMaps(marker: PlaceMarker) {
    const url = `https://www.google.com/maps/search/?api=1&query=${marker.latitude},${marker.longitude}`;
    Linking.openURL(url);
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#6C63FF" />
      </View>
    );
  }

  if (placedScreenshots.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyEmoji}>🗺️</Text>
        <Text style={styles.emptyTitle}>No places yet</Text>
        <Text style={styles.emptySubtitle}>
          When you save screenshots of restaurants or places, they'll appear on the map here.
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Places</Text>
        <Text style={styles.subtitle}>
          {placedScreenshots.length} place{placedScreenshots.length !== 1 ? 's' : ''} saved
        </Text>
      </View>

      {!geocodingDone && (
        <View style={styles.geocodePrompt}>
          <Text style={styles.geocodeText}>
            Pin {placedScreenshots.length} saved place{placedScreenshots.length !== 1 ? 's' : ''} on the map
          </Text>
          <TouchableOpacity
            style={styles.geocodeButton}
            onPress={loadMarkers}
            disabled={geocoding}
          >
            {geocoding ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text style={styles.geocodeButtonText}>Load map</Text>
            )}
          </TouchableOpacity>
        </View>
      )}

      {!GOOGLE_MAPS_KEY && (
        <View style={styles.noKeyBanner}>
          <Text style={styles.noKeyText}>
            Add EXPO_PUBLIC_GOOGLE_MAPS_KEY to your .env to enable geocoding.
          </Text>
        </View>
      )}

      <MapView
        ref={mapRef}
        style={styles.map}
        initialRegion={{
          latitude: 40.7128,
          longitude: -74.006,
          latitudeDelta: 10,
          longitudeDelta: 10,
        }}
        customMapStyle={darkMapStyle}
      >
        {markers.map((m) => {
          const meta = CATEGORY_META[m.screenshot.category] ?? CATEGORY_META.other;
          return (
            <Marker
              key={m.screenshot.id}
              coordinate={{ latitude: m.latitude, longitude: m.longitude }}
              title={m.screenshot.place_name ?? ''}
            >
              <View style={styles.pin}>
                <Text style={styles.pinEmoji}>{meta.emoji}</Text>
              </View>
              <Callout onPress={() => openInMaps(m)}>
                <View style={styles.callout}>
                  <Text style={styles.calloutTitle}>{m.screenshot.place_name}</Text>
                  <Text style={styles.calloutSummary}>{m.screenshot.summary}</Text>
                  <Text style={styles.calloutAction}>Open in Maps →</Text>
                </View>
              </Callout>
            </Marker>
          );
        })}
      </MapView>

      {geocodingDone && markers.length === 0 && (
        <View style={[styles.geocodePrompt, { backgroundColor: '#1A1A1A' }]}>
          <Text style={styles.geocodeText}>
            Couldn't geocode any places. Check your Google Maps API key.
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0A0A0A', paddingTop: 60 },
  center: { flex: 1, backgroundColor: '#0A0A0A', alignItems: 'center', justifyContent: 'center' },
  header: { paddingHorizontal: 24, marginBottom: 16 },
  title: { fontSize: 28, fontWeight: '700', color: '#FFF' },
  subtitle: { fontSize: 14, color: '#666', marginTop: 4 },
  map: { flex: 1 },
  geocodePrompt: {
    margin: 16,
    backgroundColor: '#1A1A2A',
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: '#6C63FF44',
  },
  geocodeText: { flex: 1, color: '#CCC', fontSize: 14 },
  geocodeButton: {
    backgroundColor: '#6C63FF',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    minWidth: 80,
    alignItems: 'center',
  },
  geocodeButtonText: { color: '#FFF', fontWeight: '600', fontSize: 13 },
  pin: {
    backgroundColor: '#1A1A1A',
    borderRadius: 20,
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#6C63FF',
  },
  pinEmoji: { fontSize: 18 },
  callout: { width: 200, padding: 8 },
  calloutTitle: { fontWeight: '700', fontSize: 14, marginBottom: 4 },
  calloutSummary: { fontSize: 12, color: '#666', marginBottom: 6 },
  calloutAction: { fontSize: 12, color: '#6C63FF', fontWeight: '600' },
  emptyContainer: {
    flex: 1,
    backgroundColor: '#0A0A0A',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 12,
    paddingTop: 60,
  },
  emptyEmoji: { fontSize: 64 },
  emptyTitle: { fontSize: 22, fontWeight: '700', color: '#FFF' },
  emptySubtitle: { fontSize: 15, color: '#666', textAlign: 'center', lineHeight: 22 },
  noKeyBanner: {
    marginHorizontal: 16,
    marginBottom: 8,
    backgroundColor: '#2A1A1A',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#FF6B6B44',
  },
  noKeyText: { color: '#FF6B6B', fontSize: 12 },
});

// Dark map style for Google Maps
const darkMapStyle = [
  { elementType: 'geometry', stylers: [{ color: '#212121' }] },
  { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#757575' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#212121' }] },
  { featureType: 'administrative', elementType: 'geometry', stylers: [{ color: '#757575' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#383838' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#3c3c3c' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#000000' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#3d3d3d' }] },
];
