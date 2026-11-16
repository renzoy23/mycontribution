import { Prisma } from '@prisma/client'
import { prisma } from '../db.js'

// Contributions are stored one row per member + fund + month and shown as year rows of 12 months.
// Money is always a string with two decimals.

export const FUNDS = ['MONTHLY', 'SE_VM', 'FLEXI_FUND', 'MPF', 'PENSION_BOOSTER']

export const money = value => new Prisma.Decimal(value ?? 0).toFixed(2)

const byYearDesc = map => [...map].sort(([a], [b]) => b - a)

// Member view: posted amounts only (voided rows are invisible), null for an empty month.
export async function memberContributions(memberId, fund) {
  const where = { memberId, fundType: fund, status: 'POSTED' }
  const [rows, totals] = await Promise.all([
    prisma.contribution.findMany({ where, select: { periodYear: true, periodMonth: true, amount: true } }),
    prisma.contribution.aggregate({ where, _sum: { amount: true }, _count: true }),
  ])
  const years = new Map()
  for (const row of rows) {
    if (!years.has(row.periodYear)) years.set(row.periodYear, Array(12).fill(null))
    years.get(row.periodYear)[row.periodMonth - 1] = money(row.amount)
  }
  return {
    fund,
    years: byYearDesc(years).map(([year, months]) => ({ year, months })),
    summary: { displayed: totals._count, notDisplayed: 0, posted: totals._count, totalAmount: money(totals._sum.amount) },
  }
}

// Admin view: every row, voided ones included, with the details needed to edit and explain them.
export async function adminContributions(memberId, fund) {
  const rows = await prisma.contribution.findMany({
    where: { memberId, fundType: fund },
    select: {
      id: true, periodYear: true, periodMonth: true, amount: true, status: true, voidReason: true, voidedAt: true,
      encodedAt: true, updatedAt: true, encodedBy: { select: { username: true } },
    },
  })
  const years = new Map()
  let posted = 0
  let voided = 0
  let total = new Prisma.Decimal(0)
  for (const row of rows) {
    if (!years.has(row.periodYear)) years.set(row.periodYear, Array(12).fill(null))
    years.get(row.periodYear)[row.periodMonth - 1] = {
      id: row.id, amount: money(row.amount), status: row.status, voidReason: row.voidReason, voidedAt: row.voidedAt,
      encodedBy: row.encodedBy.username, encodedAt: row.encodedAt, updatedAt: row.updatedAt,
    }
    if (row.status === 'POSTED') {
      posted += 1
      total = total.plus(row.amount)
    } else {
      voided += 1
    }
  }
  return {
    fund,
    years: byYearDesc(years).map(([year, months]) => ({
      year,
      months,
      total: money(months.reduce((sum, cell) => (cell?.status === 'POSTED' ? sum.plus(cell.amount) : sum), new Prisma.Decimal(0))),
    })),
    summary: { posted, voided, totalAmount: money(total) },
  }
}
