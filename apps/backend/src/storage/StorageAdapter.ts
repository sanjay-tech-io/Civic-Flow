import type { Readable } from 'stream'

export type MediaType = 'IMAGE' | 'VIDEO'

export interface SaveFileInput {
  stream: Readable
  filename: string
  mimetype: string
}

export interface StorageAdapter {
  save(input: SaveFileInput): Promise<{ url: string; mediaType: MediaType }>
  delete(url: string): Promise<void>
}
