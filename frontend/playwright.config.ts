import {defineConfig} from '@playwright/test'

export default defineConfig({
  testDir:'./e2e',
  use:{baseURL:'http://localhost:5173',launchOptions:{
    executablePath:process.env.PLAYWRIGHT_CHROMIUM,
  }},
  webServer:{
    command:'npm run dev -- --host localhost',
    url:'http://localhost:5173',
    env:{VITE_SUPABASE_URL:'https://example.supabase.co',VITE_SUPABASE_KEY:'browser-test-key',VITE_API_URL:'http://localhost:8000'},
    reuseExistingServer:false,
  },
})
