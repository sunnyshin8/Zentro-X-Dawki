import 'server-only';

import path from 'node:path';

const MAX_BYTES = 10 * 1024 * 1024;

const formats = [
  { mimeType: 'application/pdf' as const, extensions: ['.pdf'], signature: [0x25, 0x50, 0x44, 0x46, 0x2d] },
  { mimeType: 'image/jpeg' as const, extensions: ['.jpg', '.jpeg'], signature: [0xff, 0xd8, 0xff] },
  { mimeType: 'image/png' as const, extensions: ['.png'], signature: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
];

export function validateHealthDocumentFile(file: File, content: Buffer) {
  if (!content.length) throw new Error('empty_file');
  if (content.length > MAX_BYTES) throw new Error('file_too_large');
  const extension = path.extname(file.name).toLowerCase();
  const detected = formats.find((format) => format.signature.every((byte, index) => content[index] === byte));
  if (!detected || !detected.extensions.includes(extension)) throw new Error('unsupported_or_mismatched_file');
  if (file.type && file.type !== detected.mimeType && !(detected.mimeType === 'image/jpeg' && file.type === 'image/jpg')) {
    throw new Error('unsupported_or_mismatched_file');
  }
  const base = path.basename(file.name).replaceAll(/[\u0000-\u001f\u007f"\\/]/g, '_').trim();
  if (!base || base.length > 160) throw new Error('invalid_filename');
  return { mimeType: detected.mimeType, originalFilename: base };
}

