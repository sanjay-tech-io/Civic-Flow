import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcrypt'
const prisma = new PrismaClient()
async function main() {
  const departments = await Promise.all([
    ['Road Division','Roads, potholes, and footpath restoration',1], ['Electricity Board','Streetlights and exposed electrical risk',1], ['Water Works','Leaks, sewage, and drainage',1], ['Tree & Park Division','Trees, parks, and green cover',2], ['Waste Management','Garbage collection and dumping',2]
  ].map(([name,description,priorityLevel]: any) => prisma.department.upsert({ where:{ name }, update:{ description, priorityLevel }, create:{ name, description, priorityLevel } })))
  const pass = await bcrypt.hash('Admin@1234', 12)
  const mkUser = (email:string,name:string,role:any,password='Admin@1234') => prisma.user.upsert({ where:{ email }, update:{ role }, create:{ email, name, role, passwordHash: bcrypt.hashSync(password,12), trustScore: role==='CITIZEN'?80:0, rewardPoints: role==='CITIZEN'?25:0 } })
  const admin = await mkUser('admin@civicflow.com','CivicFlow Super Admin','SUPER_ADMIN')
  await prisma.user.update({ where:{ id: admin.id }, data:{ passwordHash: pass } })
  await mkUser('officer.road@civicflow.com','Road Municipal Officer','MUNICIPAL_OFFICER')
  await mkUser('officer.ops@civicflow.com','Operations Municipal Officer','MUNICIPAL_OFFICER')
  const workers = await Promise.all(['worker.road@civicflow.com','worker.electric@civicflow.com','worker.water@civicflow.com'].map((e,i)=>mkUser(e, ['Ravi Road Crew','Meena Electrical Crew','Arun Water Crew'][i], 'WORKER')))
  const citizens = await Promise.all([mkUser('citizen.asha@example.com','Asha Raman','CITIZEN','Citizen@1234'), mkUser('citizen.kavin@example.com','Kavin Raj','CITIZEN','Citizen@1234')])
  const samples = [
    ['Main road pothole','Large pothole near school gate blocks wheelchair access','pothole','HIGH',12.9716,77.5946,departments[0].id,citizens[0].id],
    ['Broken streetlight','Streetlight is not working on the bus stop lane','broken_streetlight','MEDIUM',12.9721,77.5951,departments[1].id,citizens[1].id],
    ['Water leak','Continuous water leak from pipe junction','water_leak','CRITICAL',12.9708,77.5938,departments[2].id,citizens[0].id],
    ['Fallen tree branch','Large branch blocking park entrance','fallen_tree','HIGH',12.973,77.596,departments[3].id,citizens[1].id],
    ['Garbage overflow','Overflowing bins beside clinic entrance','garbage_overflow','MEDIUM',12.9699,77.5927,departments[4].id,citizens[0].id]
  ]
  for (let i=0;i<samples.length;i++) { const [title,description,issueCategory,severity,latitude,longitude,departmentId,userId]: any = samples[i]; const report = await prisma.report.create({ data:{ title, description, issueCategory, severity, latitude, longitude, departmentId, userId, status: i<3?'IN_PROGRESS':'VERIFIED', aiVerificationScore: 86+i, media:{ create:{ mediaType:'IMAGE', mediaUrl:`/uploads/sample-${i+1}.jpg` } } } }); await prisma.aiLog.create({ data:{ reportId: report.id, authenticityScore: 94, clipScore: .82, severityScore: 60+i*7, ragReasoning:'Seeded civic pattern matched historical department routing.' } }); if (i<3) await prisma.task.create({ data:{ reportId: report.id, workerId: workers[i%workers.length].id, departmentId, beforeImageUrl:`/uploads/sample-${i+1}.jpg`, status: i===0?'ASSIGNED':'IN_PROGRESS' } }) }
  await prisma.notification.create({ data:{ userId: citizens[0].id, title:'Report verified', message:'Your pothole report was verified and assigned.', type:'REPORT_VERIFIED' } })
}
main().finally(async()=>prisma.$disconnect())
