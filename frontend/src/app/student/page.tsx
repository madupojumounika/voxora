'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  KeyRound,
  MessageSquare,
  Mic,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { apiFetch, ApiClientError } from '@/lib/api';
import type { Activity } from '@/lib/types';

interface AssignmentItem {
  _id: string;
  dueAt?: string | null;
  status: string;
  activityId: Activity;
  classroomId: { _id: string; name: string };
}

export default function StudentHomePage() {
  const { user, loading, refreshUser } = useAuth();
  const router = useRouter();
  const [activities, setActivities] = useState<Activity[]>([]);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [recommended, setRecommended] = useState<string>('');
  const [inviteCode, setInviteCode] = useState('');
  const [joinMsg, setJoinMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
      return;
    }
    if (user && user.role !== 'student') {
      router.push(
        user.role === 'teacher'
          ? '/teacher/classes'
          : user.role === 'school_admin'
            ? '/admin/school'
            : '/admin/platform'
      );
      return;
    }
    if (user) {
      Promise.all([
        apiFetch<{ activities: Activity[]; assignments: AssignmentItem[] }>('/api/v1/activities'),
        apiFetch<{ recommendedNextPractice: string }>('/api/v1/activities/progress'),
      ])
        .then(([actData, progData]) => {
          setActivities(actData.activities || []);
          setAssignments(actData.assignments || []);
          setRecommended(progData.recommendedNextPractice || '');
        })
        .catch(() => {});
    }
  }, [user, loading, router]);

  async function handleJoinCode(e: React.FormEvent) {
    e.preventDefault();
    setJoinMsg(null);
    try {
      const res = await apiFetch<{ classroom: { name: string } }>('/api/v1/auth/join-code', {
        method: 'POST',
        body: JSON.stringify({ inviteCode }),
      });
      setJoinMsg(`Joined classroom "${res.classroom.name}"!`);
      setInviteCode('');
      await refreshUser();
      const actData = await apiFetch<{ activities: Activity[]; assignments: AssignmentItem[] }>(
        '/api/v1/activities'
      );
      setAssignments(actData.assignments || []);
    } catch (err) {
      setJoinMsg(err instanceof ApiClientError ? err.message : 'Invalid invite code.');
    }
  }

  if (loading || !user) {
    return (
      <AppShell>
        <p className="text-sm text-slate-500">Loading your studio...</p>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-8">
        {user.consentStatus !== 'granted' && (
          <div
            role="alert"
            className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-sm font-bold text-amber-900">Guardian / School Consent Pending</p>
                <p className="text-xs text-amber-800">
                  Voice recording and AI Debate practice are locked until onboarding &amp; consent acknowledgement is completed.
                </p>
              </div>
            </div>
            <Link
              href="/onboarding"
              className="px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700"
            >
              Complete Consent Setup
            </Link>
          </div>
        )}

        {/* Recommended Next Practice Banner */}
        <section className="rounded-3xl bg-navy-900 text-white p-6 sm:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-200">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              Recommended Next Practice
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold">Welcome back, {user.displayName}</h1>
            <p className="text-sm text-slate-200 leading-relaxed">
              {recommended || 'Start with a 60-second impromptu speech or build a Claim-Reason-Evidence card.'}
            </p>
          </div>
          <Link
            href="/student/speaking"
            className="shrink-0 inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigoStudio-600 hover:bg-indigoStudio-700 text-white text-sm font-semibold"
          >
            Start Practice Now
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </section>

        {/* Quick Launch Studios */}
        <section aria-label="Practice Studios" className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Link
            href="/student/speaking"
            className="group rounded-2xl bg-white border border-slate-200 hover:border-indigoStudio-600 p-6 transition space-y-3"
          >
            <div className="h-11 w-11 rounded-xl bg-indigoStudio-50 text-indigoStudio-700 flex items-center justify-center">
              <Mic className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="font-bold text-lg group-hover:text-indigoStudio-700">Speaking Arena</h2>
            <p className="text-sm text-slate-600">
              Impromptu speaking with prep timer, voice recording, editable transcript, and typed fallback.
            </p>
          </Link>

          <Link
            href="/student/argument-lab"
            className="group rounded-2xl bg-white border border-slate-200 hover:border-emerald-600 p-6 transition space-y-3"
          >
            <div className="h-11 w-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="font-bold text-lg group-hover:text-emerald-700">Argument Lab</h2>
            <p className="text-sm text-slate-600">
              Map Claim, Reason, Evidence, Counterargument &amp; Rebuttal with live auto-save.
            </p>
          </Link>

          <Link
            href="/student/debate"
            className="group rounded-2xl bg-white border border-slate-200 hover:border-amber-600 p-6 transition space-y-3"
          >
            <div className="h-11 w-11 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
              <MessageSquare className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="font-bold text-lg group-hover:text-amber-700">AI Debate Room</h2>
            <p className="text-sm text-slate-600">
              Turn-based sparring against a side-consistent AI opponent with Safe Exit protection.
            </p>
          </Link>
        </section>

        {/* Active Assignments & Join Class */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-lg">Active Class Assignments</h2>
              <Link href="/student/progress" className="text-xs font-semibold text-indigoStudio-700 inline-flex items-center gap-1">
                <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                View My Progress
              </Link>
            </div>
            {assignments.length === 0 ? (
              <p className="text-sm text-slate-500">
                No active assignments yet. Explore open grade-band prompts below or join a class with an invite code.
              </p>
            ) : (
              <div className="space-y-3">
                {assignments.map((a) => {
                  const targetHref =
                    a.activityId.type === 'speaking'
                      ? `/student/speaking?activityId=${a.activityId._id}&assignmentId=${a._id}`
                      : a.activityId.type === 'argument_lab'
                        ? `/student/argument-lab?activityId=${a.activityId._id}`
                        : `/student/debate?activityId=${a.activityId._id}&assignmentId=${a._id}`;
                  return (
                    <div
                      key={a._id}
                      className="rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded-full bg-indigoStudio-50 text-indigoStudio-700">
                            {a.activityId.type.replace('_', ' ')}
                          </span>
                          <span className="text-xs text-slate-500">{a.classroomId?.name}</span>
                        </div>
                        <p className="font-semibold text-sm">{a.activityId.title}</p>
                        {a.dueAt && (
                          <p className="text-xs text-slate-500 inline-flex items-center gap-1">
                            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                            Due {new Date(a.dueAt).toLocaleDateString(user.locale || 'en-US')}
                          </p>
                        )}
                      </div>
                      <Link
                        href={targetHref}
                        className="shrink-0 px-4 py-2 rounded-xl bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800"
                      >
                        Launch Task
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-indigoStudio-600" aria-hidden="true" />
              <h2 className="font-bold text-base">Join a Class</h2>
            </div>
            <p className="text-xs text-slate-600">
              Enter your teacher&apos;s rotating invite code (demo code: <code className="bg-slate-100 px-1 rounded">K12-DEBATE</code>).
            </p>
            <form onSubmit={handleJoinCode} className="space-y-2.5">
              <input
                type="text"
                required
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value)}
                placeholder="e.g. K12-DEBATE"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm uppercase"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-indigoStudio-600 text-white text-xs font-semibold hover:bg-indigoStudio-700"
              >
                Join Classroom
              </button>
            </form>
            {joinMsg && <p className="text-xs font-medium text-indigoStudio-700">{joinMsg}</p>}

            <div className="pt-3 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-700 mb-2">
                Eligible Prompts ({activities.length})
              </p>
              <ul className="space-y-1.5 text-xs text-slate-600">
                {activities.slice(0, 4).map((act) => (
                  <li key={act._id} className="truncate">
                    • {act.title}
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
