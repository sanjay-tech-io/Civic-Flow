// Magic-byte sniffing for the exact 6 MIME types uploads.routes.ts allows. A client can lie
// about Content-Type, so the declared mimetype alone isn't trustworthy - this reads the real
// file signature instead. Hand-rolled rather than the `file-type` npm package: recent
// `file-type` versions are ESM-only, which fights this backend's CommonJS module setup: a
// handful of signature checks for a fixed, known set of formats is simpler and more robust
// than fighting ESM/CJS interop for one dependency.
const SIGNATURES: { mime: string; check: (buf: Buffer) => boolean }[] = [
  { mime: 'image/jpeg', check: b => b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { mime: 'image/png', check: b => b.length >= 8 && b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { mime: 'image/webp', check: b => b.length >= 12 && b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP' },
  { mime: 'video/quicktime', check: b => b.length >= 12 && b.subarray(4, 8).toString('ascii') === 'ftyp' && b.subarray(8, 12).toString('ascii') === 'qt  ' },
  { mime: 'video/mp4', check: b => b.length >= 12 && b.subarray(4, 8).toString('ascii') === 'ftyp' },
  { mime: 'video/webm', check: b => b.length >= 4 && b.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) }
]

export function sniffMimeType(buffer: Buffer): string | null {
  return SIGNATURES.find(s => s.check(buffer))?.mime ?? null
}
