import { parseOrThrow } from '../lib/validation.js'

// Replaces req.body with the parsed value, so handlers only ever see validated, normalized input.
export const validate = schema => (req, _res, next) => {
  req.body = parseOrThrow(schema, req.body ?? {})
  next()
}

// Express 5's req.query is read-only, so the parsed query goes on req.validQuery.
export const validateQuery = schema => (req, _res, next) => {
  req.validQuery = parseOrThrow(schema, req.query)
  next()
}
