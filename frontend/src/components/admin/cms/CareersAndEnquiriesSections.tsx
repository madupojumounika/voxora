'use client';

import React, { useMemo, useState } from 'react';
import { Briefcase, Download, Mail, Trash2 } from 'lucide-react';
import { apiDownloadFile, apiFetch, ApiClientError } from '@/lib/api';
import type {
  CareerOpeningDoc,
  CmsSectionCommonProps,
  ContactEnquiryDoc,
  JobApplicationDoc,
} from './cmsTypes';

interface CareersSectionProps extends CmsSectionCommonProps {
  careers: CareerOpeningDoc[];
  applications: JobApplicationDoc[];
  canPublish: boolean;
}

export function CareersSection({
  careers,
  applications,
  canPublish,
  busy,
  setBusy,
  onSuccess,
  onError,
  askConfirm,
}: CareersSectionProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [slug, setSlug] = useState('');
  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState('');
  const [location, setLocation] = useState('Remote');
  const [employmentType, setEmploymentType] = useState<CareerOpeningDoc['employmentType']>('full_time');
  const [summary, setSummary] = useState('');
  const [responsibilities, setResponsibilities] = useState('');
  const [requirements, setRequirements] = useState('');
  const [status, setStatus] = useState<'draft' | 'open' | 'closed'>('draft');

  const [appStatusFilter, setAppStatusFilter] = useState<string>('all');
  const [appNotes, setAppNotes] = useState<Record<string, string>>({});

  const visibleApplications = useMemo(() => {
    if (appStatusFilter === 'all') return applications;
    return applications.filter((a) => a.status === appStatusFilter);
  }, [applications, appStatusFilter]);

  function resetForm() {
    setEditingId(null);
    setSlug('');
    setTitle('');
    setDepartment('');
    setLocation('Remote');
    setEmploymentType('full_time');
    setSummary('');
    setResponsibilities('');
    setRequirements('');
    setStatus('draft');
  }

  function startEdit(opening: CareerOpeningDoc) {
    setEditingId(opening._id);
    setSlug(opening.slug);
    setTitle(opening.title);
    setDepartment(opening.department);
    setLocation(opening.location);
    setEmploymentType(opening.employmentType);
    setSummary(opening.summary);
    setResponsibilities((opening.responsibilities || []).join('\n'));
    setRequirements((opening.requirements || []).join('\n'));
    setStatus(opening.status);
  }

  async function saveOpening(e: React.FormEvent) {
    e.preventDefault();
    if (status === 'open' && !canPublish) {
      onError('Publishing/opening job roles requires "Publish Authority". Save as draft or contact a Platform Admin.');
      return;
    }
    setBusy(true);
    try {
      const payload = {
        slug: slug.trim() || title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        title: title.trim(),
        department: department.trim(),
        location: location.trim(),
        employmentType,
        summary: summary.trim(),
        responsibilities: responsibilities
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
        requirements: requirements
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean),
        status,
      };
      if (editingId) {
        await apiFetch(`/api/v1/admin/cms/careers/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        await onSuccess('Updated career opening cleanly.');
      } else {
        await apiFetch('/api/v1/admin/cms/careers', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        await onSuccess('Created career opening cleanly.');
      }
      resetForm();
    } catch (err) {
      onError(err instanceof ApiClientError ? err.message : 'Unable to save career opening.');
    } finally {
      setBusy(false);
    }
  }

  async function updateApplication(
    appId: string,
    nextStatus: JobApplicationDoc['status'],
    note?: string
  ) {
    setBusy(true);
    try {
      await apiFetch(`/api/v1/admin/cms/applications/${appId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus, adminNotes: note ?? '' }),
      });
      await onSuccess(`Updated applicant status to ${nextStatus}.`);
    } catch (err) {
      onError(err instanceof ApiClientError ? err.message : 'Unable to update application.');
    } finally {
      setBusy(false);
    }
  }

  async function downloadResume(app: JobApplicationDoc) {
    setBusy(true);
    try {
      await apiDownloadFile(
        `/api/v1/admin/cms/applications/${app._id}/resume`,
        app.resumeOriginalName || 'candidate-resume.pdf',
        'Failed to download private candidate resume.'
      );
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to download resume.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Create / Edit Opening */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              {editingId ? 'Edit Career Opening' : 'Create Career Opening'}
            </h2>
            {editingId && (
              <button type="button" onClick={resetForm} className="text-xs font-semibold text-slate-500 underline">
                Cancel Edit
              </button>
            )}
          </div>

          <form onSubmit={saveOpening} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                required
                placeholder="Role Title (e.g., Curriculum Designer)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2"
              />
              <input
                type="text"
                placeholder="URL Slug (auto-generated if blank)"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2 font-mono"
              />
            </div>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                type="text"
                required
                placeholder="Department"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2"
              />
              <input
                type="text"
                required
                placeholder="Location"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2"
              />
              <select
                aria-label="Employment type"
                value={employmentType}
                onChange={(e) => setEmploymentType(e.target.value as CareerOpeningDoc['employmentType'])}
                className="rounded-xl border border-slate-300 bg-white px-3 py-2"
              >
                <option value="full_time">Full Time</option>
                <option value="part_time">Part Time</option>
                <option value="internship">Internship</option>
                <option value="contract">Contract</option>
              </select>
            </div>

            <textarea
              required
              rows={3}
              placeholder="Role summary and impact..."
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <textarea
                rows={3}
                placeholder="Responsibilities (one per line)"
                value={responsibilities}
                onChange={(e) => setResponsibilities(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2"
              />
              <textarea
                rows={3}
                placeholder="Requirements (one per line)"
                value={requirements}
                onChange={(e) => setRequirements(e.target.value)}
                className="rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label htmlFor="career-status" className="font-semibold text-slate-700">
                  Status:
                </label>
                <select
                  id="career-status"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'draft' | 'open' | 'closed')}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-1.5"
                >
                  <option value="draft">Draft (Internal)</option>
                  <option value="open" disabled={!canPublish}>
                    Open (Public){!canPublish ? ' — Publish Authority Required' : ''}
                  </option>
                  <option value="closed">Closed</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {editingId ? 'Save Changes' : '+ Save Career Opening'}
              </button>
            </div>
          </form>
        </section>

        {/* Openings List */}
        <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Briefcase className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            Career Openings ({careers.length})
          </h2>

          {careers.length === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
              No active job or internship openings created yet. Use the form to add verified roles when hiring begins.
            </p>
          ) : (
            <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1">
              {careers.map((job) => (
                <div key={job._id} className="rounded-xl border border-slate-200 p-3.5 text-xs space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">{job.title}</p>
                      <p className="text-slate-500">
                        {job.department} &bull; {job.location} &bull; {job.employmentType.replace('_', ' ')}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-semibold uppercase text-[10px] ${
                        job.status === 'open'
                          ? 'bg-emerald-100 text-emerald-800'
                          : job.status === 'closed'
                            ? 'bg-slate-200 text-slate-700'
                            : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {job.status}
                    </span>
                  </div>
                  <p className="text-slate-600 line-clamp-2">{job.summary}</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => startEdit(job)}
                      className="rounded-lg border border-slate-300 px-2.5 py-1 font-semibold hover:bg-slate-50"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        askConfirm({
                          title: 'Delete Career Opening?',
                          description: `Deleting "${job.title}" permanently removes this posting and purges associated candidate applications and stored resumes.`,
                          confirmLabel: 'Delete Opening & Applications',
                          tone: 'danger',
                          action: async () => {
                            await apiFetch(`/api/v1/admin/cms/careers/${job._id}`, { method: 'DELETE' });
                            await onSuccess('Deleted career opening and linked resumes.');
                          },
                        })
                      }
                      className="rounded-lg bg-rose-50 px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Candidate Applications Inbox */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Job Applications &amp; Private Resume Review ({visibleApplications.length})
            </h2>
            <p className="text-xs text-slate-500">
              Resumes remain stored outside public web roots and are accessible only via authenticated downloads.
            </p>
          </div>
          <select
            aria-label="Filter applications by status"
            value={appStatusFilter}
            onChange={(e) => setAppStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
          >
            <option value="all">All Statuses</option>
            <option value="received">Received</option>
            <option value="reviewing">Reviewing</option>
            <option value="shortlisted">Shortlisted</option>
            <option value="rejected">Rejected</option>
            <option value="hired">Hired</option>
          </select>
        </div>

        {visibleApplications.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
            No candidate applications found for the current filter.
          </p>
        ) : (
          <div className="space-y-3">
            {visibleApplications.map((app) => {
              const roleLabel =
                typeof app.openingId === 'object' && app.openingId !== null
                  ? app.openingId.title || 'Career Opening'
                  : 'Career Opening';
              const noteVal = appNotes[app._id] ?? app.adminNotes ?? '';
              return (
                <div key={app._id} className="rounded-xl border border-slate-200 p-4 text-xs space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-slate-900">
                        {app.applicantName} &bull; <span className="font-normal text-slate-600">{app.email}</span>
                      </p>
                      <p className="text-slate-500">
                        Role: {roleLabel}
                        {app.phone ? ` • ${app.phone}` : ''}
                        {app.portfolioUrl ? ` • ${app.portfolioUrl}` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => downloadResume(app)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        Resume ({app.resumeOriginalName})
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          askConfirm({
                            title: 'Delete Candidate Application?',
                            description: `Permanently delete ${app.applicantName}'s application and private resume file?`,
                            confirmLabel: 'Delete Application',
                            tone: 'danger',
                            action: async () => {
                              await apiFetch(`/api/v1/admin/cms/applications/${app._id}`, {
                                method: 'DELETE',
                              });
                              await onSuccess('Deleted candidate application and private resume.');
                            },
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1.5 font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  {app.coverNote && <p className="rounded-lg bg-slate-50 p-2.5 text-slate-700">{app.coverNote}</p>}
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      placeholder="Reviewer notes..."
                      value={noteVal}
                      onChange={(e) => setAppNotes((prev) => ({ ...prev, [app._id]: e.target.value }))}
                      className="min-w-[200px] flex-1 rounded-lg border border-slate-300 px-3 py-1.5"
                    />
                    <select
                      aria-label={`Pipeline status for ${app.applicantName}`}
                      value={app.status}
                      disabled={busy}
                      onChange={(e) =>
                        updateApplication(app._id, e.target.value as JobApplicationDoc['status'], noteVal)
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 capitalize"
                    >
                      <option value="received">Received</option>
                      <option value="reviewing">Reviewing</option>
                      <option value="shortlisted">Shortlisted</option>
                      <option value="rejected">Rejected</option>
                      <option value="hired">Hired</option>
                    </select>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => updateApplication(app._id, app.status, noteVal)}
                      className="rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800"
                    >
                      Save Note
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

interface EnquiriesSectionProps extends CmsSectionCommonProps {
  enquiries: ContactEnquiryDoc[];
}

export function EnquiriesSection({
  enquiries,
  busy,
  setBusy,
  onSuccess,
  onError,
  askConfirm,
}: EnquiriesSectionProps) {
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [notes, setNotes] = useState<Record<string, string>>({});

  const visibleEnquiries = useMemo(() => {
    return enquiries.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          item.name.toLowerCase().includes(q) ||
          item.email.toLowerCase().includes(q) ||
          item.subject.toLowerCase().includes(q) ||
          (item.organization || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [enquiries, statusFilter, search]);

  async function saveEnquiry(id: string, status: ContactEnquiryDoc['status'], adminNote: string) {
    setBusy(true);
    try {
      await apiFetch(`/api/v1/admin/cms/enquiries/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, adminNote }),
      });
      await onSuccess('Updated contact enquiry.');
    } catch (err) {
      onError(err instanceof ApiClientError ? err.message : 'Unable to update enquiry.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <Mail className="h-4 w-4 text-indigo-600" aria-hidden="true" />
            Contact Enquiries Inbox ({visibleEnquiries.length})
          </h2>
          <p className="text-xs text-slate-500">
            Track inbound institutional, pilot, and support enquiries submitted through the corporate website.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Filter enquiries by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
          >
            <option value="all">All Statuses</option>
            <option value="new">New</option>
            <option value="in_review">In Review</option>
            <option value="resolved">Resolved</option>
          </select>
          <input
            type="search"
            placeholder="Search enquiries..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="rounded-xl border border-slate-300 px-3 py-1.5 text-xs"
          />
        </div>
      </div>

      {visibleEnquiries.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-500">
          No contact enquiries match the current filter.
        </p>
      ) : (
        <div className="space-y-3">
          {visibleEnquiries.map((item) => {
            const noteVal = notes[item._id] ?? item.adminNote ?? '';
            return (
              <div key={item._id} className="rounded-xl border border-slate-200 p-4 text-xs space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-900">{item.subject}</p>
                    <p className="text-slate-500">
                      From: <span className="font-semibold text-slate-700">{item.name}</span> ({item.email})
                      {item.organization ? ` • ${item.organization}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                        item.status === 'resolved'
                          ? 'bg-emerald-100 text-emerald-800'
                          : item.status === 'in_review'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-sky-100 text-sky-800'
                      }`}
                    >
                      {item.status.replace('_', ' ')}
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        askConfirm({
                          title: 'Delete Contact Enquiry?',
                          description: `Remove the enquiry "${item.subject}" from ${item.name}?`,
                          confirmLabel: 'Delete Enquiry',
                          tone: 'danger',
                          action: async () => {
                            await apiFetch(`/api/v1/admin/cms/enquiries/${item._id}`, {
                              method: 'DELETE',
                            });
                            await onSuccess('Deleted contact enquiry.');
                          },
                        })
                      }
                      className="rounded-lg bg-rose-50 px-2 py-1 font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      Delete
                    </button>
                  </div>
                </div>
                <p className="rounded-lg bg-slate-50 p-3 text-slate-700 whitespace-pre-wrap">{item.message}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    placeholder="Internal resolution note..."
                    value={noteVal}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [item._id]: e.target.value }))}
                    className="min-w-[200px] flex-1 rounded-lg border border-slate-300 px-3 py-1.5"
                  />
                  <select
                    aria-label={`Enquiry status for ${item.subject}`}
                    value={item.status}
                    disabled={busy}
                    onChange={(e) =>
                      saveEnquiry(item._id, e.target.value as ContactEnquiryDoc['status'], noteVal)
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5"
                  >
                    <option value="new">New</option>
                    <option value="in_review">In Review</option>
                    <option value="resolved">Resolved</option>
                  </select>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => saveEnquiry(item._id, item.status, noteVal)}
                    className="rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800"
                  >
                    Save Note
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
