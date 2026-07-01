// Minimal raw IndexedDB wrapper (no added dependency) for queuing citizen reports created
// while offline. ReportForm.tsx falls back to this when navigator.onLine is false or the
// submit request fails with a network-level error; useOfflineSync.ts drains the queue once
// connectivity returns.
const DB_NAME = 'civicflow-offline'
const DB_VERSION = 1
const STORE = 'pending-reports'

export interface QueuedReport {
  id?: number
  title: string
  description: string
  issueCategory: string
  latitude: number
  longitude: number
  file: Blob | null
  fileName: string
  fileType: string
  queuedAt: string
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => { req.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true }) }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function queueReport(report: Omit<QueuedReport, 'id' | 'queuedAt'>): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).add({ ...report, queuedAt: new Date().toISOString() })
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function getQueuedReports(): Promise<QueuedReport[]> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE, 'readonly').objectStore(STORE).getAll()
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export async function removeQueuedReport(id: number): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function countQueuedReports(): Promise<number> {
  return (await getQueuedReports()).length
}
