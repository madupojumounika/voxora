'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2 } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { apiFetch, ApiClientError } from '@/lib/api';
import type { Activity, GradeBand } from '@/lib/types';

interface ClassroomItem {
  _id: string;
  name: string;
  gradeBand: GradeBand;
}

export default function NewAssignmentPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [classes, setClasses] = useState<ClassroomItem[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [classroomId, setClassroomId] = useState('');
  const [activityId, setActivityId] = useState('');
  const [dueAt, setDueAt] = useState('');
  const [allowVoice, setAllowVoice] = useState(true);
  const [allowTyped, setAllowTyped] = useState(true);
  const [status, setStatus] = useState<'active' | 'scheduled' | 'draft'>('active');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.push('/login');
    if (user && user.role === 'teacher') {
      Promise.all([
        apiFetch<{ classes: ClassroomItem[] }>('/api/v1/teacher/classes'),
        apiFetch<{ activities: Activity[] }>('/api/v1/activities'),
      ]).then(([clsData, actData]) => {
        setClasses(clsData.classes || []);
        setActivities(actData.activities || []);
        if (clsData.classes[0]) setClassroomId(clsData.classes[0]._id);
        if (actData.activities[0]) setActivityId(actData.activities[0]._id);
      });
    }
  }, [loading, user, router]);

  const selectedClass = classes.find((c) => c._id === classroomId);
  const filteredActivities = selectedClass
    ? activities.filter((a) => a.gradeBand === selectedClass.gradeBand)
    : activities;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/api/v1/teacher/assignments', {
        method: 'POST',
        body: JSON.stringify({
          classroomId,
          activityId,
          dueAt: dueAt || null,
          status,
          allowVoice,
          allowTyped,
        }),
      });
      setSaved(true);
      window.setTimeout(() => router.push('/teacher/classes'), 1000);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Failed to publish assignment.');
    }
  }

  return (
    <AppShell>
      <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Assignment Builder</h1>
          <p className="text-sm text-slate-600">
            Assign an approved grade-band speaking, Argument Lab, or AI Debate task to your class.
          </p>
        </div>

        {error && (
          <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm text-rose-800">
            {error}
          </div>
        )}
        {saved && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4" />
            Assignment published! Returning to classes...
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="assign-class" className="block text-sm font-semibold mb-1">
              Target Classroom
            </label>
            <select
              id="assign-class"
              value={classroomId}
              onChange={(e) => setClassroomId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white"
            >
              {classes.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="assign-act" className="block text-sm font-semibold mb-1">
              Approved Activity (Filtered by Grade Band)
            </label>
            <select
              id="assign-act"
              value={activityId}
              onChange={(e) => setActivityId(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white"
            >
              {filteredActivities.map((a) => (
                <option key={a._id} value={a._id}>
                  [{a.type.replace('_', ' ')}] {a.title}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="assign-due" className="block text-sm font-semibold mb-1">
                Due Date (Optional)
              </label>
              <input
                id="assign-due"
                type="date"
                value={dueAt}
                onChange={(e) => setDueAt(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="assign-status" className="block text-sm font-semibold mb-1">
                Lifecycle Status
              </label>
              <select
                id="assign-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as 'active' | 'scheduled' | 'draft')}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="active">Active Now</option>
                <option value="scheduled">Scheduled</option>
                <option value="draft">Draft</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap gap-4 pt-1">
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={allowVoice}
                onChange={(e) => setAllowVoice(e.target.checked)}
              />
              Allow Voice Recording
            </label>
            <label className="inline-flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={allowTyped}
                onChange={(e) => setAllowTyped(e.target.checked)}
              />
              Allow Typed Fallback (Recommended for Accessibility)
            </label>
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-indigoStudio-600 hover:bg-indigoStudio-700 text-white font-semibold text-sm"
          >
            Publish Assignment
          </button>
        </form>
      </div>
    </AppShell>
  );
}
