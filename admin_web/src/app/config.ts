export const AppConfig = {
  appName: 'Resiliencesoft Leads AI',
  adminSubtitle: 'Admin Panel',
  functionsRegion: 'us-central1',
  useEmulator: import.meta.env.VITE_USE_FIREBASE_EMULATOR === 'true',
  emulatorHost: import.meta.env.VITE_FIREBASE_EMULATOR_HOST || 'localhost',
  emulatorPorts: {
    auth: 9095,
    functions: 5095,
    storage: 9195,
    dataConnect: 9399,
  },
  pageSize: 50,
} as const;
