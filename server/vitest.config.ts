import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    // dummy values so importing config/db never needs real credentials
    env: {
      SUPABASE_URL: 'http://localhost:54321',
      SUPABASE_SERVICE_ROLE_KEY: 'test-service-role',
      SESSION_ENC_KEY: Buffer.alloc(32, 7).toString('base64'),
      DEEPSEEK_API_KEY: 'test-key',
    },
  },
})
