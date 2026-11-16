// Recovery when someone can't receive sign-in PINs (lost phone, changed number, gateway down):
//   npm run reset-otp -- <username>
// Removes the account's PIN number and any pending PIN step. An admin then signs in with just their
// password and is sent to /setup-otp to register a number again; a member's number must be
// re-entered by an admin (if PINs are required for members, they can't sign in until then).
import { prisma } from '../src/db.js'
import { maskMobile } from '../src/lib/phone.js'

const username = process.argv[2]?.trim().toLowerCase()
if (!username) {
  console.error('Usage: npm run reset-otp -- <username>')
  process.exit(1)
}

try {
  const user = await prisma.user.findUnique({ where: { username } })
  if (!user) {
    console.error(`No user "${username}".`)
    process.exit(1)
  }
  await prisma.$transaction(async tx => {
    await tx.user.update({ where: { id: user.id }, data: { otpMobile: null, otpMobileVerifiedAt: null, otpEnabled: false } })
    await tx.otpChallenge.deleteMany({ where: { userId: user.id } })
    await tx.auditLog.create({
      data: {
        action: 'OTP_RESET', entity: 'User', entityId: String(user.id),
        before: { mobile: maskMobile(user.otpMobile), enabled: user.otpEnabled }, after: { mobile: null, enabled: false },
        reason: 'scripts/reset-otp.js',
      },
    })
  })
  console.log(`Removed the sign-in PIN number for "${username}" (${user.role}).`)
  console.log(user.role === 'ADMIN'
    ? 'They will be asked to register a number at their next sign-in.'
    : 'An admin can set a new number on their Login account tab.')
} finally {
  await prisma.$disconnect()
}
