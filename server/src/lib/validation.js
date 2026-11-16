import { z } from 'zod'
import { HttpError } from './errors.js'

// Shared zod building blocks for admin input. Conventions:
// - Text is trimmed and stored UPPERCASE (as the member pages display it); emails are lowercase.
// - In a PATCH body, a missing key means "leave as is" and null (or "") means "clear it".
// - Dates arrive as 'YYYY-MM-DD' and become UTC-midnight Date objects for @db.Date columns.

const blankToNull = value => (typeof value === 'string' && value.trim() === '' ? null : value)

export const requiredText = (max = 100) =>
  z.string({ required_error: 'Required.' }).trim().min(1, 'Required.').max(max, `At most ${max} characters.`).transform(s => s.toUpperCase())

export const optionalText = (max = 100) =>
  z.preprocess(blankToNull, z.string().trim().max(max, `At most ${max} characters.`).transform(s => s.toUpperCase()).nullable().optional())

const isRealDate = s => {
  const d = new Date(`${s}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s
}

export const isoDate = z.string({ required_error: 'Required.' })
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD.')
  .refine(isRealDate, 'Not a real date.')
  .transform(s => new Date(`${s}T00:00:00Z`))

export const optionalDate = z.preprocess(blankToNull, isoDate.nullable().optional())

// Member and employer numbers share the 00-0000000-0 shape.
export const idNumber = z.string({ required_error: 'Required.' }).trim().regex(/^\d{2}-\d{7}-\d$/, 'Use the format 00-0000000-0.')

export const optionalEmail = z.preprocess(blankToNull,
  z.string().trim().toLowerCase().max(254).email('Enter a valid email address.').nullable().optional())

export const optionalPhone = z.preprocess(blankToNull,
  z.string().trim().regex(/^[0-9+()\-\s]{7,20}$/, 'Digits, spaces, + ( ) - only (7–20 characters).').nullable().optional())

export const username = z.string({ required_error: 'Required.' }).trim().toLowerCase()
  .regex(/^[a-z0-9._-]{3,32}$/, '3–32 characters: letters, digits, dot, underscore or hyphen.')

export const positiveId = z.coerce.number({ invalid_type_error: 'Required.' }).int().positive('Required.')

export const listQuery = z.object({
  q: z.string().trim().max(100).optional().default(''),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})

// Route ids: anything that isn't a positive integer can't name a record, so it's a 404.
export function parseId(value) {
  const id = Number(value)
  if (!Number.isSafeInteger(id) || id < 1) throw new HttpError(404, 'Not found.', 'NOT_FOUND')
  return id
}

export function parseOrThrow(schema, value) {
  const result = schema.safeParse(value)
  if (result.success) return result.data
  const details = result.error.issues.map(issue => ({ field: issue.path.join('.'), message: issue.message }))
  throw new HttpError(400, 'Please check the highlighted fields.', 'VALIDATION', details)
}

// 409 for a unique value that's already taken, attached to the form field.
export const conflict = (field, message) => new HttpError(409, message, 'CONFLICT', [{ field, message }])

// 400 for one field, e.g. a reference to a record that doesn't exist.
export const fieldError = (field, message) => new HttpError(400, 'Please check the highlighted fields.', 'VALIDATION', [{ field, message }])
