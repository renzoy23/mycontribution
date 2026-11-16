// Appends one audit_logs row. Pass a transaction client as `db` so the log commits with the change.
// The actor defaults to the signed-in user; pass `actorUserId` when there is none yet (e.g. at login).
// Never put password hashes or tokens in `before`/`after`.
export function audit(db, req, { action, entity, entityId, before, after, reason, actorUserId = req?.user?.id ?? null }) {
  return db.auditLog.create({
    data: { actorUserId, action, entity, entityId: String(entityId), before: toJson(before), after: toJson(after), reason, ip: req?.ip },
  })
}

// Dates and Decimals become plain JSON; null/undefined are left out (Prisma needs DbNull for a JSON null).
const toJson = value => (value == null ? undefined : JSON.parse(JSON.stringify(value)))

// The fields that differ between two rows, as { before, after } holding only those keys.
// Dates compare by value, objects by content, null equals undefined. Returns null when nothing changed.
export function diff(before, after, keys = Object.keys(after)) {
  const norm = v => (v instanceof Date ? v.toISOString() : v !== null && typeof v === 'object' ? JSON.stringify(v) : String(v ?? ''))
  const changed = keys.filter(key => key in after && norm(before[key]) !== norm(after[key]))
  if (!changed.length) return null
  return {
    before: Object.fromEntries(changed.map(key => [key, before[key] ?? null])),
    after: Object.fromEntries(changed.map(key => [key, after[key] ?? null])),
  }
}
