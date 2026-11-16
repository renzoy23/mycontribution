// Tests run against a separate database: TEST_DATABASE_URL if set, otherwise DATABASE_URL with
// "_test" appended to the database name (contridb -> contridb_test). The name must end in "_test",
// because the tests TRUNCATE every table.
export function testDatabaseUrl() {
  const source = process.env.TEST_DATABASE_URL ?? process.env.DATABASE_URL
  if (!source) throw new Error('Set DATABASE_URL (or TEST_DATABASE_URL) in server/.env.')
  const url = new URL(source)
  if (!process.env.TEST_DATABASE_URL) url.pathname = `${url.pathname}_test`
  const name = url.pathname.slice(1)
  if (!name.endsWith('_test')) throw new Error(`Refusing to test against "${name}": the test database name must end in "_test".`)
  return url.toString()
}
