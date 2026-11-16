import argon2 from 'argon2'
import { randomBytes } from 'node:crypto'

export const MIN_PASSWORD_LENGTH = 12

export const hashPassword = password => argon2.hash(password, { type: argon2.argon2id })

export const verifyPassword = (hash, password) => argon2.verify(hash, password)

// 16 URL-safe characters (96 bits). Used for temporary passwords that must be changed at first login.
export const generatePassword = () => randomBytes(12).toString('base64url')
