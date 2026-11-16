// Creates an ADMIN account. This is the only way to create the first admin; there is no sign-up page.
//   npm run create-admin -- <username>
// The password comes from ADMIN_PASSWORD if set, otherwise a random one is generated and printed once.
// Either way the admin must change it at first login.
import { prisma } from '../src/db.js'
import { MIN_PASSWORD_LENGTH, generatePassword, hashPassword } from '../src/lib/password.js'

const username = process.argv[2]?.trim().toLowerCase()
if (!username || !/^[a-z0-9._-]{3,32}$/.test(username)) {
  console.error('Usage: npm run create-admin -- <username>   (3-32 chars: letters, digits, . _ -)')
  process.exit(1)
}

const supplied = process.env.ADMIN_PASSWORD
if (supplied && supplied.length < MIN_PASSWORD_LENGTH) {
  console.error(`ADMIN_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters.`)
  process.exit(1)
}
const password = supplied || generatePassword()

try {
  if (await prisma.user.findUnique({ where: { username } })) {
    console.error(`User "${username}" already exists.`)
    process.exit(1)
  }

  const user = await prisma.$transaction(async tx => {
    const created = await tx.user.create({
      data: { username, role: 'ADMIN', passwordHash: await hashPassword(password), mustChangePassword: true },
    })
    await tx.auditLog.create({
      data: { action: 'USER_CREATE', entity: 'User', entityId: String(created.id), after: { username, role: 'ADMIN' }, reason: 'scripts/create-admin.js' },
    })
    return created
  })

  console.log(`Created ADMIN "${user.username}" (id ${user.id}).`)
  if (!supplied) console.log(`Temporary password (shown once): ${password}`)
  console.log('The password must be changed at first login.')
} finally {
  await prisma.$disconnect()
}
