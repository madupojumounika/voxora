'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { apiFetch, ApiClientError } from '@/lib/api';
import type { GradeBand } from '@/lib/types';

export default function OnboardingPage() {
  const { user, loading, refreshUser } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [gradeBand, setGradeBand] = useState<GradeBand>(user?.gradeBand || 'lower_secondary');
  const [locale, setLocale] = useState(user?.locale || 'en-US');
  const [language, setLanguage] = useState(user?.language || 'en');
  const [learningGoal, setLearningGoal] = useState(
    user?.learningGoal || 'Organize my reasons clearly and speak calmly in class.'
  );
  const [guardianRef, setGuardianRef] = useState('Parent/School Consent Verified');
  const [aiNoticeAcknowledged, setAiNoticeAcknowledged] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleFinish(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await apiFetch('/api/v1/onboarding', {
        method: 'POST',
        body: JSON.stringify({
          gradeBand,
          locale,
          language,
          learningGoal,
          guardianRef,
          aiNoticeAcknowledged,
        }),
      });
      await refreshUser();
      router.push('/student');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Could not save onboarding.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell>
      <div className="max-w-2xl mx-auto bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-sm space-y-6">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-indigoStudio-700">
            Step {step} of 3 • Quick Studio Setup
          </p>
          <h1 className="text-2xl font-bold">Welcome to your Practice Studio</h1>
          <p className="text-sm text-slate-600">
            We only ask for your learning level and goal—never your date of birth, phone number, or home address.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {[1, 2, 3].map((n) => (
            <div
              key={n}
              className={`h-2 rounded-full ${n <= step ? 'bg-indigoStudio-600' : 'bg-slate-200'}`}
            />
          ))}
        </div>

        {error && (
          <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 p-3 text-sm text-rose-800">
            {error}
          </div>
        )}

        <form onSubmit={handleFinish} className="space-y-6">
          {step === 1 && (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold mb-2">Select your Experience Band</label>
                <div className="grid grid-cols-1 gap-2.5">
                  {[
                    {
                      id: 'upper_primary' as GradeBand,
                      title: 'Upper Primary (Grades 5–6)',
                      sub: 'Shorter 45–90s prompts, sentence starters, 2-turn friendly debate.',
                    },
                    {
                      id: 'lower_secondary' as GradeBand,
                      title: 'Lower Secondary (Grades 7–9)',
                      sub: 'Structured 3-turn debate, Claim-Reason-Evidence-Rebuttal builder.',
                    },
                    {
                      id: 'upper_secondary' as GradeBand,
                      title: 'Upper Secondary (Grades 10–12)',
                      sub: 'Policy motions, 4-turn clash & weighing feedback.',
                    },
                  ].map((band) => (
                    <label
                      key={band.id}
                      className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer ${
                        gradeBand === band.id
                          ? 'border-indigoStudio-600 bg-indigoStudio-50/50'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="gradeBand"
                        checked={gradeBand === band.id}
                        onChange={() => setGradeBand(band.id)}
                        className="mt-1"
                      />
                      <div>
                        <p className="text-sm font-semibold">{band.title}</p>
                        <p className="text-xs text-slate-600">{band.sub}</p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="locale" className="block text-sm font-medium mb-1">
                    School Locale
                  </label>
                  <select
                    id="locale"
                    value={locale}
                    onChange={(e) => setLocale(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="en-US">International / US (en-US)</option>
                    <option value="en-GB">UK (en-GB)</option>
                    <option value="en-IN">India (en-IN)</option>
                    <option value="en-SG">Singapore (en-SG)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="language" className="block text-sm font-medium mb-1">
                    Language
                  </label>
                  <select
                    id="language"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    <option value="en">English</option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setStep(2)}
                className="w-full py-2.5 rounded-xl bg-indigoStudio-600 text-white font-semibold text-sm hover:bg-indigoStudio-700"
              >
                Continue to Speaking Goal
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <label htmlFor="goal" className="block text-sm font-semibold mb-1.5">
                  What is your main speaking or debate goal?
                </label>
                <textarea
                  id="goal"
                  rows={3}
                  required
                  value={learningGoal}
                  onChange={(e) => setLearningGoal(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="flex-1 py-2.5 rounded-xl bg-indigoStudio-600 text-white font-semibold text-sm hover:bg-indigoStudio-700"
                >
                  Continue to AI &amp; Privacy Notice
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="rounded-xl bg-indigoStudio-50 border border-indigoStudio-100 p-4 space-y-2">
                <div className="flex items-center gap-2 text-indigoStudio-700 font-semibold text-sm">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  How AI &amp; Privacy Work Here
                </div>
                <ul className="text-xs text-slate-700 space-y-1.5 list-disc pl-5">
                  <li>AI helps you practise and gives feedback on your words—your teacher stays in charge of grading.</li>
                  <li>Your voice recordings stay private to you and your authorized teacher (auto-deleted after your school&apos;s retention window).</li>
                  <li>You can always switch to Typed Mode if you don&apos;t have a microphone, with zero penalty.</li>
                  <li>You can press the red Safe Exit button anytime during practice.</li>
                </ul>
              </div>

              <div>
                <label htmlFor="guardianRef" className="block text-sm font-medium mb-1">
                  Guardian / School Consent Reference
                </label>
                <input
                  id="guardianRef"
                  type="text"
                  required
                  value={guardianRef}
                  onChange={(e) => setGuardianRef(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                />
              </div>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={aiNoticeAcknowledged}
                  onChange={(e) => setAiNoticeAcknowledged(e.target.checked)}
                  className="mt-1"
                />
                <span className="text-sm text-slate-700">
                  I understand how AI practice works and confirm guardian/school consent is granted for voice and AI practice.
                </span>
              </label>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-sm font-medium"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={saving || !aiNoticeAcknowledged}
                  className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-indigoStudio-600 text-white font-semibold text-sm hover:bg-indigoStudio-700 disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  {saving ? 'Saving...' : 'Complete Setup & Enter Studio'}
                </button>
              </div>
            </div>
          )}
        </form>
      </div>
    </AppShell>
  );
}
