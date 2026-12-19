import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';

export const PUBLIC_MEDIA_ROOT = path.resolve(process.cwd(), 'uploads', 'public');
export const RESUME_UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads', 'resumes');

export const ALLOWED_PUBLIC_MEDIA_MIMES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/svg+xml': '.svg',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
};

export const ALLOWED_RESUME_MIMES: Record<string, string> = {
  'application/pdf': '.pdf',
  'application/msword': '.doc',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
};

function sanitizeSegment(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function resolveSafeUnderRoot(rootDir: string, storageKey: string): string {
  if (!storageKey || storageKey.includes('..') || path.isAbsolute(storageKey)) {
    throw new Error('Invalid storage key: traversal or absolute path disallowed.');
  }
  const normalized = path.normalize(storageKey);
  const fullPath = path.resolve(rootDir, normalized);
  const prefix = rootDir.endsWith(path.sep) ? rootDir : `${rootDir}${path.sep}`;
  if (!fullPath.startsWith(prefix)) {
    throw new Error('Invalid storage key: path escapes storage root.');
  }
  return fullPath;
}

export function buildPublicMediaKey(
  category: 'image' | 'banner' | 'video' | 'document',
  mimeType: string
): string {
  const ext = ALLOWED_PUBLIC_MEDIA_MIMES[mimeType];
  if (!ext) {
    throw new Error(`Unsupported public media MIME type: ${mimeType}`);
  }
  const id = crypto.randomBytes(12).toString('hex');
  return path.posix.join(sanitizeSegment(category), `${id}${ext}`);
}

export function buildResumeStorageKey(openingId: string, mimeType: string): string {
  const ext = ALLOWED_RESUME_MIMES[mimeType];
  if (!ext) {
    throw new Error(`Unsupported resume MIME type: ${mimeType}`);
  }
  const safeOpening = sanitizeSegment(openingId) || 'general';
  const id = crypto.randomBytes(12).toString('hex');
  return path.posix.join(safeOpening, `${id}${ext}`);
}

export async function savePublicMediaFile(storageKey: string, buffer: Buffer): Promise<void> {
  const fullPath = resolveSafeUnderRoot(PUBLIC_MEDIA_ROOT, storageKey);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, buffer);
}

export async function readPublicMediaFile(storageKey: string): Promise<Buffer | null> {
  try {
    const fullPath = resolveSafeUnderRoot(PUBLIC_MEDIA_ROOT, storageKey);
    return await fs.readFile(fullPath);
  } catch {
    return null;
  }
}

export async function deletePublicMediaFile(storageKey: string): Promise<boolean> {
  try {
    const fullPath = resolveSafeUnderRoot(PUBLIC_MEDIA_ROOT, storageKey);
    await fs.unlink(fullPath);
    return true;
  } catch {
    return false;
  }
}

export async function saveResumeFile(storageKey: string, buffer: Buffer): Promise<void> {
  const fullPath = resolveSafeUnderRoot(RESUME_UPLOAD_ROOT, storageKey);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, buffer);
}

export async function readResumeFile(storageKey: string): Promise<Buffer | null> {
  try {
    const fullPath = resolveSafeUnderRoot(RESUME_UPLOAD_ROOT, storageKey);
    return await fs.readFile(fullPath);
  } catch {
    return null;
  }
}

export async function deleteResumeFile(storageKey: string): Promise<boolean> {
  try {
    const fullPath = resolveSafeUnderRoot(RESUME_UPLOAD_ROOT, storageKey);
    await fs.unlink(fullPath);
    return true;
  } catch {
    return false;
  }
}
