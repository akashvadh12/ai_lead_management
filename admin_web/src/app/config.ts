export const AppConfig = {
  appName: 'Resiliencesoft Briefly AI',
  adminSubtitle: 'Workspace',
  functionsRegion: 'us-central1',
  useEmulator: process.env.NEXT_PUBLIC_USE_FIREBASE_EMULATOR === 'true',
  emulatorHost: process.env.NEXT_PUBLIC_FIREBASE_EMULATOR_HOST || 'localhost',
  emulatorPorts: {
    auth: 9095,
    firestore: 8095,
    functions: 5095,
    storage: 9195,
    dataConnect: 9399,
  },
  pageSize: 50,
} as const;
