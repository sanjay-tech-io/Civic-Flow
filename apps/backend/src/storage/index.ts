import type { StorageAdapter } from './StorageAdapter'
import { LocalDiskAdapter } from './LocalDiskAdapter'
import { S3Adapter } from './S3Adapter'
import { SupabaseAdapter } from './SupabaseAdapter'

const driver = process.env.STORAGE_DRIVER || 'local'

export const storage: StorageAdapter =
  driver === 'supabase' ? new SupabaseAdapter() :
  driver === 's3' ? new S3Adapter() :
  new LocalDiskAdapter()

export type { StorageAdapter, SaveFileInput, MediaType } from './StorageAdapter'
