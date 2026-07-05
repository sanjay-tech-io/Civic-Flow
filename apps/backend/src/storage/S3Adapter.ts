import type { SaveFileInput, StorageAdapter } from './StorageAdapter'

// Not implemented - wire up @aws-sdk/client-s3 (or a Cloudinary/GCS equivalent) here before
// setting STORAGE_DRIVER=s3. LocalDiskAdapter is fine for a single-server pilot as long as
// scripts/backup.sh is actually scheduled - move to this adapter once you scale past one
// server, or the moment you can't tolerate losing uploaded photos to a lost disk/redeploy.
export class S3Adapter implements StorageAdapter {
  async save(_input: SaveFileInput): Promise<{ url: string; mediaType: 'IMAGE' | 'VIDEO' }> {
    throw new Error('S3Adapter not configured — implement this or set STORAGE_DRIVER=local')
  }

  async delete(_url: string): Promise<void> {
    throw new Error('S3Adapter not configured — implement this or set STORAGE_DRIVER=local')
  }
}
