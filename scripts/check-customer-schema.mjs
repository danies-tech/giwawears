import { loadEnvFile } from 'node:process'
import { getSupabaseAdmin } from '../server/supabase.js'

try { loadEnvFile() } catch { /* Hosted environments inject configuration. */ }
const client = getSupabaseAdmin()
if (!client) {
  console.error('Customer schema check blocked: configure Supabase server credentials.')
  process.exitCode = 1
} else {
  const probes = [
    ['customer_profiles', 'user_id,full_name,phone_number,created_at,updated_at'],
    ['customer_addresses', 'id,user_id,recipient_name,phone_number,state,city,address_line,additional_directions,is_default,created_at,updated_at'],
    ['orders', 'id,user_id,customer_email'],
  ]
  for (const [table, columns] of probes) {
    const { error } = await client.from(table).select(columns).limit(0)
    if (error) {
      console.error(`${table}: unavailable (${error.code || 'connection error'}). Apply the customer-account migration before integration testing.`)
      process.exitCode = 1
    } else console.log(`${table}: required columns available`)
  }
}
