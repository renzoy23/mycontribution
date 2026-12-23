// Creates the test database if needed and applies pending migrations to it (non-destructive).
//   npm run db:test:setup
// Run again after adding a migration. Never touches DATABASE_URL's own database.
// The tests themselves empty the test database's tables at the start of each run.
import { spawnSync } from 'node:child_process'
import { testDatabaseUrl } from '../tests/testDatabase.js'

const url = testDatabaseUrl()
console.log(`Migrating test database "${new URL(url).pathname.slice(1)}"...`)
// Pin BOTH connection vars to the local test database. `prisma migrate` uses the schema's
// directUrl (DIRECT_URL), so overriding DATABASE_URL alone would let migrations and the tests'
// TRUNCATE run against DIRECT_URL (e.g. Supabase prod). Forcing both keeps tests local.
const result = spawnSync('npx prisma migrate deploy', { shell: true, stdio: 'inherit', env: { ...process.env, DATABASE_URL: url, DIRECT_URL: url } })
process.exit(result.status ?? 1)
