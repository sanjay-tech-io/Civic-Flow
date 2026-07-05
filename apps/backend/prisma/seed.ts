import { Readable } from 'stream'
import { deflateSync } from 'zlib'
import { PrismaClient } from '@prisma/client'
import { hashPassword } from '../src/utils/hash'
import { storage } from '../src/storage'

const prisma = new PrismaClient()

// A hand-crafted "valid JPEG" with no actual SOF/SOS image data passes magic-byte sniffing but
// browsers refuse to decode/render it (confirmed: HTTP 200, naturalWidth 0) - a real, small,
// genuinely decodable image is needed instead. PNG is easy to construct by hand (same technique
// used for the Phase 3 PWA icons): IHDR + one zlib-deflated IDAT scanline + IEND, each chunk
// framed with a CRC32. This produces an actual solid-color square that renders correctly.
function crc32(buf: Buffer): number {
  let crc = ~0
  for (const byte of buf) {
    crc ^= byte
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1))
  }
  return ~crc >>> 0
}

function pngChunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(typeAndData))
  return Buffer.concat([length, typeAndData, crc])
}

function makePlaceholderPng(size = 32): Buffer {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr.writeUInt8(8, 8)   // bit depth
  ihdr.writeUInt8(2, 9)   // color type: truecolor (RGB)
  // remaining bytes (compression, filter, interlace) default to 0

  // civic.accent teal (#0D9488) - one filter-type byte (0 = none) + 3 RGB bytes per pixel, per row
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array(size).fill([0x0d, 0x94, 0x88]).flat())])
  const raw = Buffer.concat(Array(size).fill(row))
  const idat = deflateSync(raw)

  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  return Buffer.concat([signature, pngChunk('IHDR', ihdr), pngChunk('IDAT', idat), pngChunk('IEND', Buffer.alloc(0))])
}

const PLACEHOLDER_PNG = makePlaceholderPng()

async function uploadPlaceholder(filename: string) {
  const { url } = await storage.save({ stream: Readable.from(PLACEHOLDER_PNG), filename: filename.replace(/\.jpg$/, '.png'), mimetype: 'image/png' })
  return url
}

// Coimbatore city center - all seeded reports jitter around here so the map/heatmap demo
// screens have a realistic, clustered look instead of scattered random points.
const CBE_LAT = 11.0168
const CBE_LNG = 76.9558
function jitter() { return (Math.random() - 0.5) * 0.04 } // ~±2km

const SEED_MARKER_TITLE = 'Pothole near Gandhipuram bus stand'

async function seedDepartmentsAndUsers() {
  const deptDefs: [string, string, number][] = [
    ['Road Division', 'Roads, potholes, and footpath restoration', 1],
    ['Water Works', 'Leaks, sewage, and drainage', 1],
    ['Electricity Board', 'Streetlights and exposed electrical risk', 1],
    ['Sanitation Department', 'Garbage collection and waste management', 2]
  ]
  const departments = await Promise.all(
    deptDefs.map(([name, description, priorityLevel]) =>
      prisma.department.upsert({ where: { name }, update: { description, priorityLevel }, create: { name, description, priorityLevel } })
    )
  )
  const [road, water, electricity, sanitation] = departments

  async function upsertUser(email: string, name: string, role: 'SUPER_ADMIN' | 'MUNICIPAL_OFFICER' | 'WORKER' | 'CITIZEN', password: string, departmentId?: string) {
    const passwordHash = await hashPassword(password)
    return prisma.user.upsert({
      where: { email },
      update: { role, departmentId, isActive: true },
      create: {
        email, name, role, passwordHash, departmentId,
        trustScore: role === 'CITIZEN' ? 60 + Math.round(Math.random() * 40) : 0,
        rewardPoints: role === 'CITIZEN' ? Math.round(Math.random() * 50) : 0
      }
    })
  }

  const admin = await upsertUser('admin@civicflow.com', 'CivicFlow Super Admin', 'SUPER_ADMIN', 'Admin@1234')
  const officers = await Promise.all([
    upsertUser('officer.road@civicflow.com', 'Priya Municipal Officer', 'MUNICIPAL_OFFICER', 'Officer@1234'),
    upsertUser('officer.ops@civicflow.com', 'Suresh Municipal Officer', 'MUNICIPAL_OFFICER', 'Officer@1234')
  ])

  const workers = await Promise.all([
    upsertUser('worker.road@civicflow.com', 'Ravi (Road Crew)', 'WORKER', 'Worker@1234', road.id),
    upsertUser('worker.water@civicflow.com', 'Meena (Water Crew)', 'WORKER', 'Worker@1234', water.id),
    upsertUser('worker.electric@civicflow.com', 'Arun (Electrical Crew)', 'WORKER', 'Worker@1234', electricity.id),
    upsertUser('worker.sanitation1@civicflow.com', 'Kumar (Sanitation Crew)', 'WORKER', 'Worker@1234', sanitation.id),
    upsertUser('worker.sanitation2@civicflow.com', 'Lakshmi (Sanitation Crew)', 'WORKER', 'Worker@1234', sanitation.id)
  ])

  const citizenNames = [
    'Asha Raman', 'Kavin Raj', 'Divya Shankar', 'Muthu Kumar', 'Priyanka Selvam',
    'Karthik Subramaniam', 'Deepa Natarajan', 'Vignesh Bala', 'Anitha Ganesan', 'Senthil Kumar',
    'Revathi Krishnan', 'Bala Murugan', 'Swathi Prakash', 'Gopal Rangan', 'Nithya Chandran'
  ]
  const citizens = await Promise.all(
    citizenNames.map((name, i) => upsertUser(`citizen${i + 1}@example.com`, name, 'CITIZEN', 'Citizen@1234'))
  )

  return { admin, officers, workers, departments: { road, water, electricity, sanitation }, citizens }
}

async function seedReportsAndActivity(ctx: Awaited<ReturnType<typeof seedDepartmentsAndUsers>>) {
  const already = await prisma.report.findFirst({ where: { title: SEED_MARKER_TITLE } })
  if (already) {
    console.log('Seed reports/tasks/audit logs already exist - skipping (safe to re-run).')
    return
  }

  const [beforePlaceholderUrl, afterPlaceholderUrl] = await Promise.all([
    uploadPlaceholder('seed-placeholder.jpg'),
    uploadPlaceholder('seed-placeholder-after.jpg')
  ])

  const { officers, workers, departments, citizens } = ctx
  const { road, water, electricity, sanitation } = departments

  type Template = { title: string; description: string; category: string; department: typeof road; severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' | 'EMERGENCY' }
  const templates: Template[] = [
    { title: SEED_MARKER_TITLE, description: 'Large pothole blocking wheelchair access near the bus stand entrance.', category: 'pothole', department: road, severity: 'HIGH' },
    { title: 'Cracked footpath on RS Puram main road', description: 'Uneven paving stones, tripping hazard for pedestrians.', category: 'damaged_footpath', department: road, severity: 'MEDIUM' },
    { title: 'Deep pothole on Avinashi Road', description: 'Pothole widened after last rain, affects two-wheelers badly.', category: 'pothole', department: road, severity: 'CRITICAL' },
    { title: 'Water pipe burst near Town Hall', description: 'Continuous water leak flooding the side street.', category: 'water_leak', department: water, severity: 'CRITICAL' },
    { title: 'Low water pressure in Peelamedu', description: 'Residents report very low pressure for the past week.', category: 'water_leak', department: water, severity: 'LOW' },
    { title: 'Sewage overflow near Ukkadam market', description: 'Drain overflowing onto the road, strong odor.', category: 'water_leak', department: water, severity: 'HIGH' },
    { title: 'Streetlight out on Trichy Road', description: 'Entire stretch dark at night, safety concern.', category: 'broken_streetlight', department: electricity, severity: 'MEDIUM' },
    { title: 'Exposed wire near Gandhipuram signal', description: 'Live wire hanging low near a bus stop.', category: 'exposed_wire', department: electricity, severity: 'EMERGENCY' },
    { title: 'Flickering streetlights in Saibaba Colony', description: 'Several lights flickering, likely a transformer issue.', category: 'broken_streetlight', department: electricity, severity: 'LOW' },
    { title: 'Garbage overflow near Race Course', description: 'Bins overflowing for several days, attracting stray animals.', category: 'garbage_overflow', department: sanitation, severity: 'MEDIUM' },
    { title: 'Uncollected waste in Ramanathapuram', description: 'Weekly collection missed twice in a row.', category: 'garbage_overflow', department: sanitation, severity: 'HIGH' },
    { title: 'Fallen tree blocking lane in Vadavalli', description: 'Branch fell after storm, blocking one lane of traffic.', category: 'fallen_tree', department: road, severity: 'HIGH' }
  ]

  function randomCitizen() { return citizens[Math.floor(Math.random() * citizens.length)].id }
  function coords() { return { latitude: CBE_LAT + jitter(), longitude: CBE_LNG + jitter() } }

  async function createReport(t: Template, status: 'PENDING' | 'VERIFIED' | 'IN_PROGRESS' | 'COMPLETED' | 'REJECTED', opts: { reporterCount?: number; createdAt?: Date; updatedAt?: Date } = {}) {
    const userId = randomCitizen()
    const report = await prisma.report.create({
      data: {
        title: t.title, description: t.description, issueCategory: t.category, severity: t.severity,
        status, departmentId: t.department.id, userId, reporterCount: opts.reporterCount ?? 1,
        aiVerificationScore: status === 'REJECTED' ? 38 : 82 + Math.round(Math.random() * 15),
        ...coords(),
        ...(opts.createdAt && { createdAt: opts.createdAt }),
        ...(opts.updatedAt && { updatedAt: opts.updatedAt }),
        media: { create: [{ mediaType: 'IMAGE', mediaUrl: beforePlaceholderUrl }] }
      }
    })
    await prisma.aiLog.create({
      data: {
        reportId: report.id,
        authenticityScore: status === 'REJECTED' ? 40 : 90,
        clipScore: status === 'REJECTED' ? 0.3 : 0.85,
        severityScore: 50 + Math.round(Math.random() * 40),
        ragReasoning: 'Seeded demo data - AI reasoning not from a real model run.'
      }
    })
    await prisma.reportStatusHistory.create({ data: { reportId: report.id, status: 'PENDING', note: 'Report submitted by citizen' } })
    if (status !== 'PENDING') {
      await prisma.reportStatusHistory.create({
        data: {
          reportId: report.id,
          status: status === 'REJECTED' ? 'REJECTED' : 'VERIFIED',
          note: status === 'REJECTED' ? 'Submitted image failed authenticity verification.' : `AI verification passed. Severity: ${t.severity}.`
        }
      })
    }
    return report
  }

  // Five per status across PENDING/VERIFIED/REJECTED (no task needed), cycling through templates.
  for (let i = 0; i < 5; i++) await createReport(templates[i % templates.length], 'PENDING')
  const verifiedReports = []
  for (let i = 0; i < 5; i++) verifiedReports.push(await createReport(templates[(i + 2) % templates.length], 'VERIFIED'))
  for (let i = 0; i < 5; i++) await createReport(templates[(i + 4) % templates.length], 'REJECTED')

  // IN_PROGRESS and COMPLETED reports get a matching Task row. createdAt/updatedAt are backdated
  // with a real gap between them - without this, analytics.service.ts's publicSummary() computes
  // avgResolutionHours from (updatedAt - createdAt) on COMPLETED reports, which is always exactly
  // 0 when both timestamps default to "now" at seed time (the bug behind the landing page's
  // placeholder-looking "avg 0h to resolve").
  for (let i = 0; i < 5; i++) {
    const t = templates[(i + 6) % templates.length]
    const submittedAt = new Date(Date.now() - (2 + Math.random() * 24) * 3_600_000)
    const report = await createReport(t, 'IN_PROGRESS', { createdAt: submittedAt, updatedAt: submittedAt })
    const worker = workers[i % workers.length]
    await prisma.task.create({ data: { reportId: report.id, workerId: worker.id, departmentId: t.department.id, status: 'IN_PROGRESS', beforeImageUrl: beforePlaceholderUrl } })
    await prisma.reportStatusHistory.create({ data: { reportId: report.id, status: 'IN_PROGRESS', note: `Auto-dispatched to worker ${worker.id}` } })
  }
  for (let i = 0; i < 5; i++) {
    const t = templates[(i + 8) % templates.length]
    const resolutionHours = 6 + Math.random() * 48
    const submittedAt = new Date(Date.now() - resolutionHours * 3_600_000)
    const resolvedAt = new Date()
    const report = await createReport(t, 'COMPLETED', { createdAt: submittedAt, updatedAt: resolvedAt })
    const worker = workers[i % workers.length]
    await prisma.task.create({
      data: {
        reportId: report.id, workerId: worker.id, departmentId: t.department.id, status: 'COMPLETED',
        beforeImageUrl: beforePlaceholderUrl, afterImageUrl: afterPlaceholderUrl,
        completedAt: resolvedAt, aiCompletionScore: 85 + Math.round(Math.random() * 10)
      }
    })
    await prisma.reportStatusHistory.create({ data: { reportId: report.id, status: 'IN_PROGRESS', note: 'Auto-dispatched to worker' } })
    await prisma.reportStatusHistory.create({ data: { reportId: report.id, status: 'COMPLETED', note: 'AI completion validation passed.' } })
  }

  // Two duplicate clusters against two of the VERIFIED reports above - demos the merge UI.
  const [masterA, masterB] = verifiedReports
  const clusterSizes = [3, 2]
  for (const [master, count] of [[masterA, clusterSizes[0]], [masterB, clusterSizes[1]]] as const) {
    for (let i = 0; i < count; i++) {
      const dupTemplate = templates.find(t => t.category === master.issueCategory) || templates[0]
      const dup = await createReport(dupTemplate, 'PENDING')
      await prisma.report.update({ where: { id: dup.id }, data: { status: 'DUPLICATE', duplicateClusterId: master.id } })
      await prisma.reportStatusHistory.create({ data: { reportId: dup.id, status: 'DUPLICATE', note: `Merged into existing report ${master.id}` } })
    }
    await prisma.report.update({ where: { id: master.id }, data: { reporterCount: { increment: count } } })
  }

  // Audit log entries - a mix of the actions the app actually writes.
  const auditEntries: { userId: string; action: string; entityType: string; entityId: string; metadata: object }[] = [
    { userId: ctx.admin.id, action: 'REGISTER', entityType: 'User', entityId: ctx.admin.id, metadata: {} },
    { userId: officers[0].id, action: 'LOGIN', entityType: 'User', entityId: officers[0].id, metadata: {} },
    { userId: officers[1].id, action: 'LOGIN', entityType: 'User', entityId: officers[1].id, metadata: {} },
    { userId: officers[0].id, action: 'ASSIGN_REPORT', entityType: 'Report', entityId: verifiedReports[0].id, metadata: { workerId: workers[0].id } },
    { userId: officers[1].id, action: 'UPDATE_REPORT_STATUS', entityType: 'Report', entityId: verifiedReports[1].id, metadata: { status: 'VERIFIED' } },
    { userId: ctx.admin.id, action: 'UPDATE_USER', entityType: 'User', entityId: workers[0].id, metadata: { departmentId: road.id } },
    { userId: ctx.admin.id, action: 'UPDATE_USER', entityType: 'User', entityId: citizens[0].id, metadata: { isActive: true } },
    { userId: officers[0].id, action: 'UPDATE_REPORT_STATUS', entityType: 'Report', entityId: masterA.id, metadata: { note: 'Escalated after duplicate cluster grew.' } },
    { userId: ctx.admin.id, action: 'CREATE_DEPARTMENT', entityType: 'Department', entityId: sanitation.id, metadata: { name: sanitation.name } },
    { userId: officers[1].id, action: 'ASSIGN_REPORT', entityType: 'Report', entityId: masterB.id, metadata: { workerId: workers[1].id } }
  ]
  await prisma.auditLog.createMany({ data: auditEntries })

  await prisma.notification.create({ data: { userId: citizens[0].id, title: 'Report verified', message: 'Your pothole report was verified and assigned.', type: 'REPORT_VERIFIED' } })
  await prisma.notification.create({ data: { userId: workers[0].id, title: 'New task assigned', message: "You've been assigned a HIGH priority pothole issue.", type: 'TASK_ASSIGNED' } })

  console.log(`Seeded ${5 + 5 + 5 + 5 + 5 + clusterSizes[0] + clusterSizes[1]} reports, ${auditEntries.length} audit log entries, 2 duplicate clusters.`)
}

async function main() {
  const ctx = await seedDepartmentsAndUsers()
  await seedReportsAndActivity(ctx)
  console.log('Seed complete.')
}

main()
  .catch(err => { console.error(err); process.exit(1) })
  .finally(async () => prisma.$disconnect())
