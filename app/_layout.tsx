import { useEffect } from 'react';
import { Stack, router } from 'expo-router';
import { useFonts } from 'expo-font';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useAuth } from '../hooks/useAuth';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const { firebaseUser, user, loading } = useAuth();
  const [fontsLoaded] = useFonts({
    // Add custom fonts here if needed
  });

  useEffect(() => {
    if (!loading && fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [loading, fontsLoaded]);

  useEffect(() => {
    if (loading) return;
    if (!firebaseUser) {
      router.replace('/sign-in');
    } else if (!user?.cadence) {
      router.replace('/onboarding/preferences');
    } else {
      router.replace('/(tabs)');
    }
  }, [firebaseUser, user, loading]);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="sign-up" />
        <Stack.Screen name="onboarding/preferences" />
        <Stack.Screen name="onboarding/scan" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="category/[id]" />
      </Stack>
    </GestureHandlerRootView>
  );
}
