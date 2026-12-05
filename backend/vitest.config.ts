import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'], testTimeout: 20_000,
    env: {
      NODE_ENV: 'test', MONGODB_URI: 'mongodb://127.0.0.1:1/unused', JWT_SECRET: 'test-secret-test-secret-test-secret-123',
      ANDROID_SYNC_SECRET: 'test-android-pepper-123456', FRONTEND_URL: 'http://localhost:5173', BACKEND_URL: 'http://localhost:4000',
      AI_MODE: 'mock', STORAGE_PROVIDER: 'local', LOCAL_STORAGE_DIR: './.test-storage', MAX_UPLOAD_MB: '5', LOG_LEVEL: 'silent',
    },
  },
});
