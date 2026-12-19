'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Briefcase, CheckCircle2, MapPin, RefreshCw, Send, ShieldAlert, Upload } from 'lucide-react';
import type { CareerOpeningDoc } from '@/components/admin/cms/cmsTypes';
import { apiFetch, ApiClientError } from '@/lib/api';

const EMPLOYMENT_LABELS: Record<CareerOpeningDoc['employmentType'], string> = {
  full_time: 'Full Time',
  part_time: 'Part Time',
  internship: 'Internship',
  contract: 'Contract',
};

export function CareersClient({
  initialOpenings,
  departments: initialDepartments,
  serverOffline = false,
}: {
  initialOpenings: CareerOpeningDoc[];
  departments: string[];
  serverOffline?: boolean;
}) {
  const [openings, setOpenings] = useState<CareerOpeningDoc[]>(initialOpenings);
  const [departments, setDepartments] = useState<string[]>(initialDepartments);
  const [loading, setLoading] = useState(serverOffline);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedDept, setSelectedDept] = useState('all');
  const [selectedType, setSelectedType] = useState('all');
  const [activeOpening, setActiveOpening] = useState<CareerOpeningDoc | null>(null);

  const [applicantName, setApplicantName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [portfolioUrl, setPortfolioUrl] = useState('');
  const [coverNote, setCoverNote] = useState('');
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  async function reloadCareers() {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await apiFetch<{ openings: CareerOpeningDoc[]; departments: string[] }>(
        '/api/v1/public/careers'
      );
      setOpenings(res.openings || []);
      setDepartments(res.departments || []);
    } catch (err) {
      setLoadError(err instanceof ApiClientError ? err.message : 'Unable to load open positions right now.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (serverOffline) {
      reloadCareers();
    }
  }, [serverOffline]);

  const filtered = useMemo(() => {
    return openings.filter((job) => {
      if (selectedDept !== 'all' && job.department !== selectedDept) return false;
      if (selectedType !== 'all' && job.employmentType !== selectedType) return false;
      return true;
    });
  }, [openings, selectedDept, selectedType]);

  function openApplyForm(job: CareerOpeningDoc) {
    setActiveOpening(job);
    setSubmitError(null);
    setSubmitSuccess(null);
  }

  async function handleApply(e: React.FormEvent) {
    e.preventDefault();
    if (!activeOpening) return;
    if (!resumeFile) {
      setSubmitError('Please attach your resume (PDF, DOC, or DOCX, max 5 MB).');
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    setSubmitSuccess(null);

    try {
      const form = new FormData();
      form.append('applicantName', applicantName.trim());
      form.append('email', email.trim());
      if (phone.trim()) form.append('phone', phone.trim());
      if (portfolioUrl.trim()) form.append('portfolioUrl', portfolioUrl.trim());
      if (coverNote.trim()) form.append('coverNote', coverNote.trim());
      form.append('resume', resumeFile);

      const res = await apiFetch<{ applicationId: string; message: string }>(
        `/api/v1/public/careers/${activeOpening._id}/apply`,
        {
          method: 'POST',
          body: form,
        }
      );

      setSubmitSuccess(`${res.message} (Reference: ${res.applicationId})`);
      setApplicantName('');
      setEmail('');
      setPhone('');
      setPortfolioUrl('');
      setCoverNote('');
      setResumeFile(null);
      setFileKey((k) => k + 1);
    } catch (err) {
      setSubmitError(err instanceof ApiClientError ? err.message : 'Unable to submit application.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-xs">
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filter by department"
            value={selectedDept}
            onChange={(e) => setSelectedDept(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2"
          >
            <option value="all">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <select
            aria-label="Filter by employment type"
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2"
          >
            <option value="all">All Types</option>
            <option value="full_time">Full Time</option>
            <option value="part_time">Part Time</option>
            <option value="internship">Internship</option>
            <option value="contract">Contract</option>
          </select>
        </div>
        <span className="text-slate-500 font-medium">
          Showing {filtered.length} open role{filtered.length === 1 ? '' : 's'}
        </span>
      </div>

      {loading ? (
        <div className="space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-44 rounded-3xl border border-slate-200 bg-white animate-pulse" />
          ))}
        </div>
      ) : loadError ? (
        <div role="alert" className="rounded-3xl border border-rose-200 bg-rose-50 p-6 flex flex-wrap items-center justify-between gap-3 text-xs text-rose-800">
          <span className="inline-flex items-center gap-2 font-medium">
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            {loadError}
          </span>
          <button
            type="button"
            onClick={reloadCareers}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-700 px-3.5 py-2 font-semibold text-white hover:bg-rose-800"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" /> Retry
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-12 text-center space-y-2">
          <Briefcase className="h-8 w-8 text-slate-400 mx-auto" aria-hidden="true" />
          <p className="text-sm font-bold text-navy-900">No open roles published right now</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Only approved, open positions managed in the Tavlori CMS appear here. You are welcome to send a general introduction via our Contact Us page.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((job) => (
            <article key={job._id} className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-full bg-indigoStudio-50 px-3 py-0.5 font-semibold text-indigoStudio-700">
                      {job.department}
                    </span>
                    <span className="rounded-full bg-slate-100 px-3 py-0.5 font-medium text-slate-700">
                      {EMPLOYMENT_LABELS[job.employmentType]}
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-500">
                      <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                      {job.location}
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-navy-900">{job.title}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => openApplyForm(job)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigoStudio-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigoStudio-700 transition"
                >
                  Apply Now
                </button>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">{job.summary}</p>

              {(job.responsibilities?.length > 0 || job.requirements?.length > 0) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 text-xs text-slate-700">
                  {job.responsibilities?.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="font-bold text-navy-900 uppercase tracking-wider">Responsibilities</p>
                      <ul className="list-disc pl-4 space-y-1">
                        {job.responsibilities.map((r, i) => <li key={i}>{r}</li>)}
                      </ul>
                    </div>
                  )}
                  {job.requirements?.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="font-bold text-navy-900 uppercase tracking-wider">
                        Required Skills, Eligibility &amp; Application
                      </p>
                      <ul className="list-disc pl-4 space-y-1">
                        {job.requirements.map((r, i) => <li key={i}>{r}</li>)}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Application Drawer / Card */}
      {activeOpening && (
        <section
          aria-label={`Apply for ${activeOpening.title}`}
          className="rounded-3xl border border-indigoStudio-200 bg-white p-6 sm:p-8 shadow-lg space-y-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-indigoStudio-700">
                Candidate Application
              </p>
              <h3 className="text-xl font-bold text-navy-900">{activeOpening.title}</h3>
            </div>
            <button
              type="button"
              onClick={() => setActiveOpening(null)}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Close Form
            </button>
          </div>

          {submitError && (
            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 flex items-start gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{submitError}</span>
            </div>
          )}

          {submitSuccess && (
            <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900 flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{submitSuccess}</span>
            </div>
          )}

          <form onSubmit={handleApply} className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="app-name" className="block font-semibold text-slate-700 mb-1">Full Name *</label>
                <input
                  id="app-name"
                  type="text"
                  required
                  minLength={2}
                  value={applicantName}
                  onChange={(e) => setApplicantName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label htmlFor="app-email" className="block font-semibold text-slate-700 mb-1">Email Address *</label>
                <input
                  id="app-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label htmlFor="app-phone" className="block font-semibold text-slate-700 mb-1">Phone (optional)</label>
                <input
                  id="app-phone"
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label htmlFor="app-portfolio" className="block font-semibold text-slate-700 mb-1">LinkedIn / Portfolio URL (optional)</label>
                <input
                  id="app-portfolio"
                  type="text"
                  value={portfolioUrl}
                  onChange={(e) => setPortfolioUrl(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                />
              </div>
            </div>

            <div>
              <label htmlFor="app-note" className="block font-semibold text-slate-700 mb-1">Cover Note (optional)</label>
              <textarea
                id="app-note"
                rows={3}
                value={coverNote}
                onChange={(e) => setCoverNote(e.target.value)}
                placeholder="Tell us about your relevant experience..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>

            <div>
              <label htmlFor="app-resume" className="block font-semibold text-slate-700 mb-1">
                Resume Upload * (PDF, DOC, or DOCX — max 5 MB, stored privately)
              </label>
              <div className="flex items-center gap-3">
                <Upload className="h-4 w-4 text-indigoStudio-600 shrink-0" aria-hidden="true" />
                <input
                  key={fileKey}
                  id="app-resume"
                  type="file"
                  required
                  accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
                  className="w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-5 py-2.5 font-semibold text-white hover:bg-navy-800 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                {submitting ? 'Submitting Application...' : 'Submit Application'}
              </button>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
