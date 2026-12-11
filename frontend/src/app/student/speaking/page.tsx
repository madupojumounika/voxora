'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Keyboard,
  Mic,
  ShieldAlert,
  Square,
} from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { useAuth } from '@/components/AuthProvider';
import { apiFetch, ApiClientError } from '@/lib/api';
import type { Activity, FeedbackReport } from '@/lib/types';

function SpeakingArenaContent() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialActivityId = searchParams.get('activityId');
  const assignmentId = searchParams.get('assignmentId');

  const [activities, setActivities] = useState<Activity[]>([]);
  const [selectedActivityId, setSelectedActivityId] = useState<string>('');
  const [stage, setStage] = useState<'prepare' | 'respond' | 'verify'>('prepare');
  const [showScaffold, setShowScaffold] = useState(true);
  const [prepSeconds, setPrepSeconds] = useState(60);
  const [inputMode, setInputMode] = useState<'audio' | 'typed'>('audio');
  const [recording, setRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [micBanner, setMicBanner] = useState<string | null>(null);
  const [typedText, setTypedText] = useState('');
  const [verifiedTranscript, setVerifiedTranscript] = useState('');
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const liveSpeechRef = useRef<string>('');
  const [livePreview, setLivePreview] = useState('');

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ activities: Activity[] }>('/api/v1/activities?type=speaking')
      .then((res) => {
        setActivities(res.activities || []);
        const pick =
          res.activities.find((a) => a._id === initialActivityId)?._id ||
          res.activities[0]?._id ||
          '';
        setSelectedActivityId(pick);
      })
      .catch(() => {});
  }, [user, initialActivityId]);

  // Prep countdown timer
  useEffect(() => {
    if (stage !== 'prepare' || prepSeconds <= 0) return;
    const id = window.setInterval(() => setPrepSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, [stage, prepSeconds]);

  // Recording elapsed clock with 180s max-duration cap
  useEffect(() => {
    if (!recording) return;
    const id = window.setInterval(() => {
      setElapsedSec((s) => {
        if (s + 1 >= 180) {
          stopRecording();
          return 180;
        }
        return s + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [recording]);

  const activeActivity = activities.find((a) => a._id === selectedActivityId);

  async function ensureSession(mode: 'audio' | 'typed'): Promise<string> {
    if (sessionId) return sessionId;
    const res = await apiFetch<{ session: { _id: string } }>('/api/v1/sessions/speaking', {
      method: 'POST',
      headers: {
        'Idempotency-Key': `speak_${selectedActivityId}_${Date.now()}`,
      },
      body: JSON.stringify({
        activityId: selectedActivityId,
        assignmentId: assignmentId || null,
        inputMode: mode,
      }),
    });
    setSessionId(res.session._id);
    return res.session._id;
  }

  async function startRecording() {
    setError(null);
    setMicBanner(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      liveSpeechRef.current = '';
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        setAudioBlob(blob);
        setAudioPreviewUrl(URL.createObjectURL(blob));
        stream.getTracks().forEach((t) => t.stop());
      };
      mediaRecorderRef.current = recorder;
      recorder.start();
      setLivePreview('');
      // Start optional browser Web Speech API live captioning where supported
      const SpeechRec =
        (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
          .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
      if (SpeechRec) {
        try {
          const rec = new SpeechRec() as {
            continuous: boolean;
            interimResults: boolean;
            lang: string;
            onresult: (e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
            start: () => void;
            stop: () => void;
          };
          rec.continuous = true;
          rec.interimResults = true;
          rec.lang = user?.locale || 'en-US';
          rec.onresult = (e) => {
            let text = '';
            for (let i = 0; i < e.results.length; i++) {
              text += `${e.results[i][0].transcript} `;
            }
            liveSpeechRef.current = text.trim();
            setLivePreview(text.trim());
          };
          rec.start();
          recognitionRef.current = rec;
        } catch {
          // Ignore if browser speech recognition unavailable
        }
      }
      setElapsedSec(0);
      setRecording(true);
    } catch {
      setMicBanner(
        'Microphone access was denied or unavailable. Switched cleanly to Typed Fallback — Delivery will be marked Not Assessed without penalty.'
      );
      setInputMode('typed');
    }
  }

  function stopRecording() {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setRecording(false);
  }

  async function handleTranscribeStep() {
    if (!selectedActivityId) return;
    setError(null);
    setBusy(true);
    try {
      const id = await ensureSession(inputMode);
      const form = new FormData();
      form.append('inputMode', inputMode);
      form.append('audioDurationSec', String(Math.max(elapsedSec, 15)));
      if (inputMode === 'typed') {
        form.append('typedText', typedText);
      } else {
        if (audioBlob) form.append('audio', audioBlob, 'speech.webm');
        if (liveSpeechRef.current) form.append('browserTranscript', liveSpeechRef.current);
      }

      const res = await apiFetch<{
        submission: { verifiedTranscript: string };
        confidenceWarning: string | null;
      }>(`/api/v1/sessions/${id}/transcribe`, {
        method: 'POST',
        body: form,
      });

      setVerifiedTranscript(res.submission.verifiedTranscript);
      if (res.confidenceWarning) setMicBanner(res.confidenceWarning);
      setStage('verify');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Transcription failed; please try typed mode.');
    } finally {
      setBusy(false);
    }
  }

  async function handleEvaluate() {
    if (!sessionId) return;
    setError(null);
    setBusy(true);
    try {
      const res = await apiFetch<{ feedbackReport: FeedbackReport }>(
        `/api/v1/sessions/${sessionId}/evaluate`,
        {
          method: 'POST',
          body: JSON.stringify({
            verifiedTranscript,
            inputMode,
            audioDurationSec: inputMode === 'audio' ? Math.max(elapsedSec, 15) : undefined,
          }),
        }
      );
      router.push(`/student/feedback/${res.feedbackReport._id}`);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to evaluate right now.');
    } finally {
      setBusy(false);
    }
  }

  async function handleSafeExit() {
    if (recording) stopRecording();
    if (sessionId) {
      await apiFetch(`/api/v1/sessions/${sessionId}/safe-exit`, { method: 'POST' }).catch(() => {});
    }
    router.push('/student');
  }

  return (
    <AppShell>
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Speaking Arena</h1>
            <p className="text-sm text-slate-600">
              Prepare calmly, record or type your speech, verify your transcript, and get evidence-based coaching.
            </p>
          </div>
          <button
            type="button"
            onClick={handleSafeExit}
            className="px-4 py-2 rounded-xl border-2 border-rose-500 text-rose-700 font-semibold text-xs hover:bg-rose-50"
          >
            Safe Exit
          </button>
        </div>

        {/* Prompt Picker + Scaffold */}
        <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label htmlFor="prompt-select" className="text-xs font-semibold uppercase text-slate-500">
              Approved Grade-Band Prompt
            </label>
            <select
              id="prompt-select"
              value={selectedActivityId}
              disabled={stage !== 'prepare'}
              onChange={(e) => {
                setSelectedActivityId(e.target.value);
                setPrepSeconds(60);
              }}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm bg-white disabled:opacity-60"
            >
              {activities.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.title}
                </option>
              ))}
            </select>
          </div>

          {activeActivity && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-3">
              <p className="font-semibold text-base text-navy-900">{activeActivity.promptText}</p>
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => setShowScaffold((s) => !s)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigoStudio-700"
                >
                  {showScaffold ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  {showScaffold ? 'Hide 3-Bullet Planning Scaffold' : 'Show 3-Bullet Planning Scaffold'}
                </button>
                <span className="text-xs font-medium text-slate-500">Focus: {activeActivity.skillFocus}</span>
              </div>
              {showScaffold && activeActivity.scaffoldBullets.length > 0 && (
                <ul className="text-xs text-slate-700 space-y-1 list-disc pl-5">
                  {activeActivity.scaffoldBullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>

        {error && (
          <div role="alert" className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-sm text-rose-800 flex items-start gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {micBanner && (
          <div role="status" className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-sm text-amber-900 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{micBanner}</span>
          </div>
        )}

        {/* Stage 1: Prepare */}
        {stage === 'prepare' && (
          <section className="bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-4">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-indigoStudio-50 text-indigoStudio-700 font-semibold text-sm">
              <Clock className="h-4 w-4" aria-hidden="true" />
              Prep Timer: {prepSeconds}s
            </div>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Take a moment to organize your main point and one real-world example. You can start speaking whenever you feel ready.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={() => setStage('respond')}
                className="px-6 py-2.5 rounded-xl bg-indigoStudio-600 text-white font-semibold text-sm hover:bg-indigoStudio-700"
              >
                Begin Speaking / Typing Now
              </button>
            </div>
          </section>
        )}

        {/* Stage 2: Respond (Audio or Typed Fallback) */}
        {stage === 'respond' && (
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setInputMode('audio')}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold ${
                    inputMode === 'audio' ? 'bg-indigoStudio-600 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                  Voice Recording
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (recording) stopRecording();
                    setInputMode('typed');
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold ${
                    inputMode === 'typed' ? 'bg-indigoStudio-600 text-white' : 'bg-slate-100 text-slate-700'
                  }`}
                >
                  <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
                  Switch to Typed Fallback
                </button>
              </div>
              <span className="text-xs text-slate-500">
                {inputMode === 'audio' ? `Max 180s • Elapsed: ${elapsedSec}s` : 'Delivery marked Not Assessed without penalty'}
              </span>
            </div>

            {inputMode === 'audio' ? (
              <div className="text-center py-6 space-y-4">
                <p className="text-xs text-slate-500">
                  Audio stays private to you and your authorized teacher.
                </p>
                <div className="flex justify-center gap-3">
                  {!recording ? (
                    <button
                      type="button"
                      onClick={startRecording}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-indigoStudio-600 hover:bg-indigoStudio-700 text-white font-semibold text-sm"
                    >
                      <Mic className="h-4 w-4" aria-hidden="true" />
                      {audioBlob ? 'Record Again' : 'Start Recording'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={stopRecording}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm animate-pulse"
                    >
                      <Square className="h-4 w-4" aria-hidden="true" />
                      Stop Recording ({elapsedSec}s)
                    </button>
                  )}
                </div>

                {livePreview && (
                  <div className="max-w-lg mx-auto rounded-xl bg-slate-50 border border-slate-200 p-3 text-left text-xs text-slate-700">
                    <span className="font-semibold text-indigoStudio-700 block mb-1">Live Caption Preview:</span>
                    {livePreview}
                  </div>
                )}

                {audioPreviewUrl && !recording && (
                  <div className="max-w-md mx-auto pt-2 space-y-3">
                    <audio controls src={audioPreviewUrl} className="w-full" />
                  </div>
                )}

                <div className="pt-2">
                  <button
                    type="button"
                    disabled={busy || recording || !audioBlob}
                    onClick={handleTranscribeStep}
                    className="px-6 py-2.5 rounded-xl bg-navy-900 text-white text-sm font-semibold disabled:opacity-50"
                  >
                    {busy ? 'Generating Transcript...' : 'Continue to Transcript Review'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <label htmlFor="typed-speech" className="block text-sm font-semibold">
                  Type your speech response
                </label>
                <textarea
                  id="typed-speech"
                  rows={6}
                  value={typedText}
                  onChange={(e) => setTypedText(e.target.value)}
                  placeholder="Start with your main claim, add 1-2 clear reasons, a concrete example, and a short closing sentence..."
                  className="w-full rounded-xl border border-slate-300 p-3.5 text-sm"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={busy || typedText.trim().length < 8}
                    onClick={handleTranscribeStep}
                    className="px-6 py-2.5 rounded-xl bg-navy-900 text-white text-sm font-semibold disabled:opacity-50"
                  >
                    {busy ? 'Preparing Review...' : 'Review & Verify Response'}
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Stage 3: Verify & Edit Transcript */}
        {stage === 'verify' && (
          <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
            <div className="flex items-center gap-2 text-emerald-700 font-semibold text-sm">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
              Step 3: Review &amp; Fix Any Transcription Errors Before Evaluation
            </div>
            <p className="text-xs text-slate-600">
              You are never penalized for speech-to-text typos. Edit any misheard words below, then submit for formative feedback.
            </p>
            <textarea
              rows={6}
              aria-label="Editable verified transcript"
              value={verifiedTranscript}
              onChange={(e) => setVerifiedTranscript(e.target.value)}
              className="w-full rounded-xl border border-slate-300 p-3.5 text-sm"
            />
            <div className="flex flex-wrap justify-between gap-3">
              <button
                type="button"
                onClick={() => setStage('respond')}
                className="px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium"
              >
                Retry Recording / Typing
              </button>
              <button
                type="button"
                disabled={busy || verifiedTranscript.trim().length < 5}
                onClick={handleEvaluate}
                className="px-6 py-2.5 rounded-xl bg-indigoStudio-600 hover:bg-indigoStudio-700 text-white text-sm font-semibold disabled:opacity-50"
              >
                {busy ? 'Evaluating...' : 'Submit for Feedback'}
              </button>
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}

export default function SpeakingArenaPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading Speaking Arena...</div>}>
      <SpeakingArenaContent />
    </Suspense>
  );
}
