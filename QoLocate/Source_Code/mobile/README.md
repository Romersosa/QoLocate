# QoLocate Mobile App

A React Native mobile application for Quality of Life Prediction in Metro Manila.

## Prerequisites

- Node.js 18 or higher
- npm or yarn
- React Native CLI
- Android Studio (for Android development)
- Xcode (for iOS development, macOS only)

## Setup

1. **Install Node.js dependencies:**
   ```bash
   cd mobile
   npm install
   ```

2. **Install additional dependencies (if needed):**
   ```bash
   npm install babel-plugin-module-resolver --save-dev
   npm install @react-native-async-storage/async-storage
   ```

3. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   Edit `.env` with your actual values.

4. **iOS Setup (macOS only):**
   ```bash
   cd ios
   pod install
   cd ..
   ```

5. **Android Setup:**
   - Open Android Studio
   - Open the `android` folder as a project
   - Sync Gradle files

## Running the App

### Start Metro Bundler
```bash
npm start
```

### Run on Android
```bash
npm run android
```

### Run on iOS (macOS only)
```bash
npm run ios
```

## Project Structure

```
mobile/
├── src/
│   ├── components/     # Reusable UI components
│   │   ├── charts/     # Chart components (RadarChart, etc.)
│   │   ├── common/     # Common components (CityCard, etc.)
│   │   └── maps/       # Map components
│   ├── screens/        # Screen components
│   │   ├── auth/       # Authentication screens
│   │   ├── home/       # Home and explore screens
│   │   ├── city/       # City detail screens
│   │   ├── compare/    # Comparison screens
│   │   └── profile/    # Profile screens
│   ├── navigation/     # Navigation configuration
│   ├── services/       # API services
│   ├── store/          # Zustand state management
│   ├── hooks/          # Custom React hooks
│   ├── utils/          # Utility functions
│   ├── types/          # TypeScript type definitions
│   └── constants/      # App constants
├── assets/             # Static assets
├── android/            # Android native code
├── ios/                # iOS native code
└── package.json
```

## Key Features

- **User Authentication:** Login/Register with email
- **QoL Index:** View quality of life scores across 7 domains
- **City Comparison:** Compare up to 5 cities side by side
- **Interactive Maps:** Explore cities on a map with score visualization
- **AI Insights:** Get AI-generated explanations and recommendations

## Tech Stack

- React Native 0.73
- TypeScript
- React Navigation 6
- Zustand (State Management)
- React Native Paper (UI Components)
- Victory Native (Charts)
- react-native-maps (Maps)
- Axios (HTTP Client)
