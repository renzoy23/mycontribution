import { Router } from 'express'
import { z } from 'zod'
import { prisma } from '../../db.js'
import { audit, diff } from '../../lib/audit.js'
import { HttpError } from '../../lib/errors.js'
import { conflict, idNumber, parseId, requiredText } from '../../lib/validation.js'
import { validate, validateQuery } from '../../middleware/validate.js'

// /api/admin/employers: the employers that coverage history (and later contributions) point at.
// Not deletable: coverage and contributions reference them.

const fields = { employerNo: idNumber, name: requiredText(120) }
const createSchema = z.object(fields)
const updateSchema = z.object(fields).partial()
const listSchema = z.object({ q: z.string().trim().max(100).optional().default('') })

const view = e => ({ id: e.id, employerNo: e.employerNo, name: e.name, coverageCount: e._count?.coverage ?? 0, updatedAt: e.updatedAt })

async function assertEmployerNoFree(employerNo, exceptId) {
  if (await prisma.employer.findFirst({ where: { employerNo, id: { not: exceptId } } })) throw conflict('employerNo', 'Another employer already has this ID number.')
}

export function employersRouter() {
  const router = Router()

  // The full list (small); `q` narrows it for pickers.
  router.get('/', validateQuery(listSchema), async (req, res) => {
    const { q } = req.validQuery
    const where = q ? { OR: [{ employerNo: { contains: q } }, { name: { contains: q, mode: 'insensitive' } }] } : {}
    const rows = await prisma.employer.findMany({ where, orderBy: { name: 'asc' }, take: 500, include: { _count: { select: { coverage: true } } } })
    res.json({ items: rows.map(view) })
  })

  router.post('/', validate(createSchema), async (req, res) => {
    await assertEmployerNoFree(req.body.employerNo)
    const employer = await prisma.$transaction(async tx => {
      const created = await tx.employer.create({ data: req.body })
      await audit(tx, req, { action: 'EMPLOYER_CREATE', entity: 'Employer', entityId: created.id, after: req.body })
      return created
    })
    res.status(201).json(view(employer))
  })

  router.patch('/:id', validate(updateSchema), async (req, res) => {
    const id = parseId(req.params.id)
    const before = await prisma.employer.findUnique({ where: { id } })
    if (!before) throw new HttpError(404, 'Employer not found.', 'NOT_FOUND')
    const changes = diff(before, req.body)
    if (!changes) return res.json(view(before))
    if ('employerNo' in changes.after) await assertEmployerNoFree(req.body.employerNo, id)
    const employer = await prisma.$transaction(async tx => {
      const updated = await tx.employer.update({ where: { id }, data: changes.after, include: { _count: { select: { coverage: true } } } })
      await audit(tx, req, { action: 'EMPLOYER_UPDATE', entity: 'Employer', entityId: id, ...changes })
      return updated
    })
    res.json(view(employer))
  })

  return router
}
