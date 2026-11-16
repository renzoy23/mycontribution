// Recovery for any account, including a locked-out admin (there is no one else to unlock them):
//   npm run reset-password -- <username>
// Sets a temporary password (RESET_PASSWORD if set, else generated and printed once), unlocks the
// account, signs out all its sessions, and requires a new password at next sign-in.
// Does not re-enable a DISABLED account; that is an admin decision made in the app.
import { prisma } from '../src/db.js'
import { MIN_PASSWORD_LENGTH, generatePassword, hashPassword } from '../src/lib/password.js'

const username = process.argv[2]?.trim().toLowerCase()
if (!username) {
  console.error('Usage: npm run reset-password -- <username>')
  process.exit(1)
}

const supplied = process.env.RESET_PASSWORD
if (supplied && supplied.length < MIN_PASSWORD_LENGTH) {
  console.error(`RESET_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters.`)
  process.exit(1)
}
const password = supplied || generatePassword()

try {
  const user = await prisma.user.findUnique({ where: { username } })
  if (!user) {
    console.error(`No user "${username}".`)
    process.exit(1)
  }

  await prisma.$transaction(async tx => {
    await tx.user.update({
      where: { id: user.id },
      data: {
        passwordHash: await hashPassword(password), mustChangePassword: true, passwordChangedAt: new Date(),
        failedAttempts: 0, ...(user.status === 'LOCKED' && { status: 'ACTIVE' }),
      },
    })
    await tx.session.deleteMany({ where: { userId: user.id } })
    await tx.auditLog.create({
      data: {
        action: 'PASSWORD_RESET', entity: 'User', entityId: String(user.id),
        before: { status: user.status }, after: { status: user.status === 'LOCKED' ? 'ACTIVE' : user.status },
        reason: 'scripts/reset-password.js',
      },
    })
  })

  console.log(`Reset password for "${username}" (${user.role}).`)
  if (user.status === 'LOCKED') console.log('The account was LOCKED and is now ACTIVE.')
  if (user.status === 'DISABLED') console.log('Note: the account is still DISABLED.')
  if (!supplied) console.log(`Temporary password (shown once): ${password}`)
  console.log('The password must be changed at next sign-in.')
} finally {
  await prisma.$disconnect()
}
