import fs from 'fs/promises';
import path from 'path';

const PRIVATE_UPLOAD_ROOT = path.resolve(process.cwd(), 'uploads', 'private');

function sanitizeSegment(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function buildPrivateAudioKey(schoolId: string | null, sessionId: string): string {
  const safeSchool = sanitizeSegment(schoolId || 'open');
  const safeSession = sanitizeSegment(sessionId);
  return `${safeSchool}/${safeSession}.webm`;
}

function resolveSafePath(audioKey: string): string {
  const normalized = path.normalize(audioKey).replace(/^(\.\.(\/|\\|$))+/, '');
  const fullPath = path.resolve(PRIVATE_UPLOAD_ROOT, normalized);
  if (!fullPath.startsWith(PRIVATE_UPLOAD_ROOT)) {
    throw new Error('Invalid private audio storage key.');
  }
  return fullPath;
}

export async function savePrivateAudio(audioKey: string, buffer: Buffer): Promise<void> {
  const fullPath = resolveSafePath(audioKey);
  await fs.mkdir(path.dirname(fullPath), { recursive: true });
  await fs.writeFile(fullPath, buffer);
}

export async function readPrivateAudio(audioKey: string): Promise<Buffer | null> {
  try {
    const fullPath = resolveSafePath(audioKey);
    return await fs.readFile(fullPath);
  } catch {
    return null;
  }
}

export async function deletePrivateAudio(audioKey: string): Promise<boolean> {
  try {
    const fullPath = resolveSafePath(audioKey);
    await fs.unlink(fullPath);
    return true;
  } catch {
    return false;
  }
}
