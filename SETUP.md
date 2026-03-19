# Vaultd — Setup Guide

## Prerequisites

- Node.js 18+
- Expo CLI: `npm install -g expo-cli`
- iOS Simulator (Xcode) or physical iOS device with Expo Go

## 1. Install dependencies

```bash
npm install
```

## 2. Configure environment variables

Copy `.env.example` to `.env` and fill in your keys:

```bash
cp .env.example .env
```

### Firebase setup
1. Go to [Firebase Console](https://console.firebase.google.com)
2. Create a new project
3. Enable **Authentication** (Email/Password)
4. Enable **Firestore Database**
5. Enable **Storage**
6. Add an iOS app and copy the config values to `.env`

**Firestore security rules** — paste into Firebase Console → Firestore → Rules:
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
    match /screenshots/{screenshotId} {
      allow read, write: if request.auth != null && request.auth.uid == resource.data.user_id;
      allow create: if request.auth != null && request.auth.uid == request.resource.data.user_id;
    }
    match /digests/{digestId} {
      allow read, write: if request.auth != null && request.auth.uid == resource.data.user_id;
      allow create: if request.auth != null && request.auth.uid == request.resource.data.user_id;
    }
  }
}
```

**Storage rules:**
```
rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /screenshots/{userId}/{allPaths=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```

### Claude API
1. Go to [Anthropic Console](https://console.anthropic.com)
2. Create an API key
3. Add it as `EXPO_PUBLIC_CLAUDE_API_KEY` in `.env`

### Google Maps (optional — for map view)
1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Enable **Maps SDK for iOS** and **Geocoding API**
3. Create an API key and add it as `EXPO_PUBLIC_GOOGLE_MAPS_KEY`

## 3. Add placeholder assets

Create the following placeholder images (or use your own):
- `assets/images/icon.png` (1024×1024)
- `assets/images/splash.png` (1284×2778)
- `assets/images/adaptive-icon.png` (1024×1024)
- `assets/images/favicon.png` (48×48)
- `assets/images/notification-icon.png` (96×96)

## 4. Run the app

```bash
# Start development server
npm start

# iOS Simulator
npm run ios
```

## Project structure

```
app/
  _layout.tsx           # Root layout (auth guard)
  sign-in.tsx           # Sign in screen
  sign-up.tsx           # Sign up screen
  onboarding/
    preferences.tsx     # Digest cadence selection
    scan.tsx            # Photo permission + scan
  (tabs)/
    _layout.tsx         # Tab bar
    index.tsx           # Home / vault overview
    map.tsx             # Map of saved places
    digest.tsx          # Wrapped-style digest
    settings.tsx        # Settings
  category/
    [id].tsx            # Category folder view

lib/
  firebase.ts           # Firebase init
  ai.ts                 # Claude API integration
  notifications.ts      # Expo push notifications

hooks/
  useAuth.ts            # Firebase auth state
  useScreenshots.ts     # Screenshots + folder logic

types/
  index.ts              # TypeScript types + category metadata
```

## Architecture notes

- **No backend server** — everything is Firebase + Claude API called client-side
- **Screenshot detection** — filters camera roll by matching device screen resolution
- **Confidence threshold** — screenshots with confidence < 0.6 go to "uncategorized"
- **Sensitive data** — screenshots flagged as `is_sensitive` are stored but excluded from digests and the main UI
- **Digest generation** — calls Claude claude-opus-4-6 to write the summary in a warm, personal tone
