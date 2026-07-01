import { vi } from 'vitest'

// A minimal in-memory stand-in for PrismaClient, covering only the operations the report
// lifecycle pipeline (workers + reports/tasks services) actually calls. Not a general Prisma
// mock - deliberately narrow so the test asserts real state transitions instead of "was this
// function called" trivia.
function applyUpdate(current: any, data: Record<string, any>) {
  const next = { ...current }
  for (const [key, value] of Object.entries(data)) {
    if (value && typeof value === 'object' && 'increment' in value) next[key] = (current[key] || 0) + value.increment
    else if (value !== undefined) next[key] = value
  }
  return next
}

export function createFakePrisma() {
  const reports = new Map<string, any>()
  const tasks = new Map<string, any>()
  const aiLogs = new Map<string, any>()
  const statusHistory: any[] = []
  const departments = new Map<string, any>()
  const users = new Map<string, any>()

  return {
    _state: { reports, tasks, aiLogs, statusHistory, departments, users },
    report: {
      findUniqueOrThrow: vi.fn(async ({ where: { id } }: any) => {
        const r = reports.get(id)
        if (!r) throw new Error(`report ${id} not found`)
        return { ...r, media: r.media || [] }
      }),
      update: vi.fn(async ({ where: { id }, data }: any) => {
        const updated = applyUpdate(reports.get(id), data)
        reports.set(id, updated)
        return { ...updated }
      }),
      create: vi.fn(async ({ data }: any) => {
        const id = data.id || `report-${reports.size + 1}`
        const row = { id, status: 'PENDING', severity: 'LOW', reporterCount: 1, createdAt: new Date(), updatedAt: new Date(), ...data, media: (data.media?.create || []).map((m: any, i: number) => ({ id: `media-${id}-${i}`, ...m })) }
        reports.set(id, row)
        return row
      })
    },
    task: {
      findUniqueOrThrow: vi.fn(async ({ where: { id } }: any) => {
        const t = tasks.get(id)
        if (!t) throw new Error(`task ${id} not found`)
        const report = reports.get(t.reportId)
        const department = t.departmentId ? departments.get(t.departmentId) : undefined
        return { ...t, report, department }
      }),
      update: vi.fn(async ({ where: { id }, data }: any) => {
        const updated = applyUpdate(tasks.get(id), data)
        tasks.set(id, updated)
        return { ...updated }
      }),
      upsert: vi.fn(async ({ where: { reportId }, create, update }: any) => {
        const existing = [...tasks.values()].find(t => t.reportId === reportId)
        if (existing) {
          const updated = applyUpdate(existing, update)
          tasks.set(existing.id, updated)
          return { ...updated }
        }
        const id = `task-${tasks.size + 1}`
        const row = { id, status: 'ASSIGNED', assignedAt: new Date(), reportId, ...create }
        tasks.set(id, row)
        return row
      })
    },
    aiLog: {
      findUnique: vi.fn(async ({ where: { reportId } }: any) => aiLogs.get(reportId) ? { ...aiLogs.get(reportId) } : null),
      upsert: vi.fn(async ({ where: { reportId }, create, update }: any) => {
        const merged = { ...(aiLogs.get(reportId) || { reportId }), ...(aiLogs.has(reportId) ? update : create) }
        aiLogs.set(reportId, merged)
        return { ...merged }
      })
    },
    reportStatusHistory: {
      create: vi.fn(async ({ data }: any) => { statusHistory.push(data); return data })
    },
    department: {
      findFirst: vi.fn(async ({ where: { name } }: any) => [...departments.values()].find(d => d.name === name) || null)
    },
    reportMedia: {
      findFirst: vi.fn(async ({ where: { reportId } }: any) => reports.get(reportId)?.media?.[0] || null)
    },
    user: {
      findFirst: vi.fn(async ({ where: { role } }: any) => [...users.values()].find(u => u.role === role) || null)
    },
    auditLog: {
      create: vi.fn(async ({ data }: any) => data)
    },
    // test setup helpers, not part of the real Prisma API
    seedDepartment: (dept: any) => departments.set(dept.id, dept),
    seedUser: (user: any) => users.set(user.id, user),
    seedReport: (report: any) => reports.set(report.id, report)
  }
}
