'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ClipboardList, Plus, RefreshCw, Users } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { apiFetch } from '@/lib/api';
import { GRADE_BAND_LABELS, type GradeBand } from '@/lib/types';

interface ClassroomItem {
  _id: string;
  name: string;
  gradeBand: GradeBand;
  inviteCodeHint: string;
  inviteExpiresAt: string;
  students: Array<{ _id: string; displayName: string; email: string; consentStatus: string }>;
}

interface AssignmentItem {
  _id: string;
  status: 'draft' | 'scheduled' | 'active' | 'due' | 'closed';
  dueAt?: string | null;
  submissionCount?: number;
  activityId?: { title: string; type: string };
}

interface SubmissionItem {
  _id: string;
  mode: string;
  completedAt?: string;
  studentId?: { displayName: string; gradeBand?: string };
  activityId?: { title: string; type: string };
  feedbackReport?: { _id: string; oneImprovement: string; teacherNote?: string } | null;
}

export default function TeacherClassesPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [classes, setClasses] = useState<ClassroomItem[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [submissions, setSubmissions] = useState<SubmissionItem[]>([]);
  const [newName, setNewName] = useState('');
  const [newBand, setNewBand] = useState<GradeBand>('lower_secondary');
  const [creating, setCreating] = useState(false);

  async function loadData() {
    const res = await apiFetch<{
      classes: ClassroomItem[];
      assignments: AssignmentItem[];
      submissions: SubmissionItem[];
    }>('/api/v1/teacher/classes');
    setClasses(res.classes || []);
    setAssignments(res.assignments || []);
    setSubmissions(res.submissions || []);
  }

  async function toggleAssignmentStatus(id: string, current: string) {
    const next = current === 'closed' ? 'active' : 'closed';
    await apiFetch(`/api/v1/teacher/assignments/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: next }),
    });
    await loadData();
  }

  useEffect(() => {
    if (!loading && !user) router.push('/login');
    if (user && user.role === 'teacher') {
      loadData().catch(() => {});
    }
  }, [loading, user, router]);

  async function createClass(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      await apiFetch('/api/v1/teacher/classes', {
        method: 'POST',
        body: JSON.stringify({ name: newName, gradeBand: newBand }),
      });
      setNewName('');
      await loadData();
    } finally {
      setCreating(false);
    }
  }

  async function rotateCode(classId: string) {
    await apiFetch(`/api/v1/teacher/classes/${classId}/rotate-code`, { method: 'POST' });
    await loadData();
  }

  return (
    <AppShell>
      <div className="space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Teacher Lite • Classes &amp; Reviews</h1>
            <p className="text-sm text-slate-600">
              Manage your rosters, rotating invite codes, and inspect enrolled students&apos; submissions.
            </p>
          </div>
          <Link
            href="/teacher/assignments/new"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigoStudio-600 hover:bg-indigoStudio-700 text-white text-xs font-semibold"
          >
            <ClipboardList className="h-4 w-4" aria-hidden="true" />
            New Class Assignment
          </Link>
        </div>

        {/* Create Class */}
        <form
          onSubmit={createClass}
          className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row gap-3 items-end"
        >
          <div className="flex-1 w-full">
            <label htmlFor="cls-name" className="block text-xs font-semibold text-slate-600 mb-1">
              New Classroom Name
            </label>
            <input
              id="cls-name"
              type="text"
              required
              placeholder="e.g. Grade 9 Persuasive Speaking"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="w-full sm:w-64">
            <label htmlFor="cls-band" className="block text-xs font-semibold text-slate-600 mb-1">
              Experience Band
            </label>
            <select
              id="cls-band"
              value={newBand}
              onChange={(e) => setNewBand(e.target.value as GradeBand)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="upper_primary">Upper Primary (Grades 5–6)</option>
              <option value="lower_secondary">Lower Secondary (Grades 7–9)</option>
              <option value="upper_secondary">Upper Secondary (Grades 10–12)</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={creating}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-navy-900 text-white text-xs font-semibold"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create Class
          </button>
        </form>

        {/* Class Cards & Rosters */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {classes.map((c) => (
            <div key={c._id} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-bold text-lg">{c.name}</h2>
                  <p className="text-xs text-slate-500">{GRADE_BAND_LABELS[c.gradeBand]}</p>
                </div>
                <div className="text-right">
                  <span className="inline-block font-mono text-xs font-bold px-2.5 py-1 rounded-lg bg-indigoStudio-50 text-indigoStudio-700">
                    {c.inviteCodeHint}
                  </span>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Expires {new Date(c.inviteExpiresAt).toLocaleDateString()}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between border-y border-slate-100 py-2.5 text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                  <Users className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  {c.students.length} Enrolled Student(s)
                </span>
                <button
                  type="button"
                  onClick={() => rotateCode(c._id)}
                  className="inline-flex items-center gap-1 font-semibold text-indigoStudio-700 hover:underline"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Rotate Invite Code
                </button>
              </div>

              <div className="space-y-1.5">
                {c.students.length === 0 ? (
                  <p className="text-xs text-slate-500">Share the invite code above so students can join.</p>
                ) : (
                  c.students.map((st) => (
                    <div
                      key={st._id}
                      className="flex items-center justify-between text-xs bg-slate-50 rounded-lg px-3 py-2"
                    >
                      <span className="font-medium">{st.displayName}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-semibold ${
                          st.consentStatus === 'granted'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        Consent: {st.consentStatus}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          ))}
        </section>

        {/* Class Assignments Lifecycle */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
          <h2 className="font-bold text-lg">Published Class Assignments</h2>
          {assignments.length === 0 ? (
            <p className="text-sm text-slate-500">No assignments published yet.</p>
          ) : (
            <div className="space-y-2.5">
              {assignments.map((a) => (
                <div key={a._id} className="rounded-xl border border-slate-200 p-3.5 flex flex-wrap items-center justify-between gap-3 text-sm">
                  <div>
                    <p className="font-semibold">{a.activityId?.title || 'Activity'}</p>
                    <p className="text-xs text-slate-500 capitalize">
                      {a.activityId?.type?.replace('_', ' ')} • {a.submissionCount ?? 0} submission(s)
                      {a.dueAt ? ` • Due ${new Date(a.dueAt).toLocaleDateString()}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full capitalize ${
                        a.status === 'closed' ? 'bg-slate-200 text-slate-700' : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {a.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => toggleAssignmentStatus(a._id, a.status)}
                      className="px-3 py-1 rounded-lg border border-slate-300 text-xs font-semibold hover:bg-slate-50"
                    >
                      {a.status === 'closed' ? 'Reopen' : 'Close'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Student Submissions for Review */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
          <h2 className="font-bold text-lg">Recent Student Submissions</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2 pr-4">Student</th>
                  <th className="py-2 pr-4">Activity</th>
                  <th className="py-2 pr-4">Mode</th>
                  <th className="py-2 pr-4">Teacher Note</th>
                  <th className="py-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {submissions.map((sub) => (
                  <tr key={sub._id}>
                    <td className="py-3 pr-4 font-medium">{sub.studentId?.displayName || 'Student'}</td>
                    <td className="py-3 pr-4">{sub.activityId?.title || 'Activity'}</td>
                    <td className="py-3 pr-4 text-xs capitalize">{sub.mode.replace('_', ' ')}</td>
                    <td className="py-3 pr-4 text-xs text-slate-600">
                      {sub.feedbackReport?.teacherNote ? 'Added' : 'Pending'}
                    </td>
                    <td className="py-3">
                      {sub.feedbackReport ? (
                        <Link
                          href={`/teacher/reviews/${sub.feedbackReport._id}`}
                          className="text-xs font-semibold text-indigoStudio-700 hover:underline"
                        >
                          Inspect &amp; Coach
                        </Link>
                      ) : (
                        <span className="text-xs text-slate-400">Evaluating</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
