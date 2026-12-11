import mongoose from 'mongoose';
import { AuditEvent } from '../models/index.js';

interface AuditInput {
  schoolId?: string | null;
  actorId?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  metadata?: Record<string, unknown>;
}

const REDACTED_KEYS = new Set(['rawTranscript', 'verifiedTranscript', 'audio', 'password', 'email', 'content']);

function sanitizeMetadata(meta: Record<string, unknown> = {}): Record<string, unknown> {
  const safe: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(meta)) {
    if (REDACTED_KEYS.has(k)) {
      safe[k] = '[REDACTED]';
    } else {
      safe[k] = v;
    }
  }
  return safe;
}

export async function recordAuditEvent(input: AuditInput): Promise<void> {
  try {
    await AuditEvent.create({
      schoolId: input.schoolId && mongoose.isValidObjectId(input.schoolId) ? input.schoolId : null,
      actorId: input.actorId && mongoose.isValidObjectId(input.actorId) ? input.actorId : null,
      action: input.action,
      resourceType: input.resourceType,
      resourceId: input.resourceId || null,
      metadata: sanitizeMetadata(input.metadata),
    });
  } catch (err) {
    console.error('Audit log write failed:', err instanceof Error ? err.message : 'unknown');
  }
}
