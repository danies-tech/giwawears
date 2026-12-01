import { loadEnvFile } from 'node:process'
import { getProductsFromSupabase, isSupabaseConfigured } from '../server/supabase.js'

try { loadEnvFile() } catch { /* .env is optional when variables are injected by the shell. */ }

if (!isSupabaseConfigured()) {
  console.log('Supabase check skipped: set SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY).')
  process.exit(0)
}

const products = await getProductsFromSupabase()
console.log(`Supabase connection OK: ${products.length} products retrieved.`)
