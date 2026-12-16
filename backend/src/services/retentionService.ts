import { Submission } from '../models/index.js';
import { recordAuditEvent } from './auditService.js';
import { deletePrivateAudio } from './storageService.js';

export async function runRetentionPurge(actorId?: string | null): Promise<{ purgedCount: number }> {
  const expired = await Submission.find({
    retentionUntil: { $lt: new Date() },
    privateAudioKey: { $ne: null },
  });

  let purgedCount = 0;
  for (const sub of expired) {
    if (sub.privateAudioKey) {
      await deletePrivateAudio(sub.privateAudioKey);
      sub.privateAudioKey = null;
      await sub.save();
      purgedCount += 1;
    }
  }

  await recordAuditEvent({
    actorId: actorId || null,
    action: 'privacy.retention_purge',
    resourceType: 'submission',
    metadata: { purgedCount },
  });

  return { purgedCount };
}

export function startRetentionScheduler(intervalMs = 6 * 60 * 60 * 1000): NodeJS.Timeout {
  const timer = setInterval(() => {
    runRetentionPurge(null).catch((err) => {
      console.error('Scheduled retention purge error:', err instanceof Error ? err.message : 'unknown');
    });
  }, intervalMs);
  timer.unref();
  return timer;
}
