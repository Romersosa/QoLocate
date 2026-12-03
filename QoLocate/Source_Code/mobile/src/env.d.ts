// Expo inlines EXPO_PUBLIC_* variables at bundle time; this only tells
// TypeScript that `process.env` exists (no Node types in a React Native app).
declare const process: {
  env: {
    EXPO_PUBLIC_API_URL?: string;
  };
};
