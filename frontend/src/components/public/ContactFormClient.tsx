'use client';

import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Mail, MapPin, Send, ShieldAlert } from 'lucide-react';
import type { SiteSettingsDoc } from '@/components/admin/cms/cmsTypes';
import { apiFetch, ApiClientError } from '@/lib/api';
import { formatPlaceholderText } from '@/lib/publicCms';

export function ContactFormClient({
  settings: initialSettings,
  serverOffline = false,
}: {
  settings: SiteSettingsDoc | null;
  serverOffline?: boolean;
}) {
  const [settings, setSettings] = useState<SiteSettingsDoc | null>(initialSettings);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [organization, setOrganization] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!serverOffline) return;
    apiFetch<{ settings: SiteSettingsDoc | null }>('/api/v1/public/site')
      .then((res) => {
        if (res.settings) setSettings(res.settings);
      })
      .catch(() => {});
  }, [serverOffline]);

  const emailInfo = formatPlaceholderText(settings?.contactEmail, 'care@tavlori.cv');
  const addressInfo = formatPlaceholderText(settings?.businessAddress, 'Hyderabad, Telangana, India');
  const hoursInfo = formatPlaceholderText(settings?.businessHours, 'Monday–Friday, 9:00 AM–6:00 PM IST');

  const emailHref = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInfo.text)
    ? `mailto:${emailInfo.text}`
    : undefined;

  const channels = [
    { label: 'Contact Email', icon: Mail, text: emailInfo.text, href: emailHref },
    { label: 'Business Address', icon: MapPin, text: addressInfo.text },
    { label: 'Business Hours', icon: Clock, text: hoursInfo.text },
  ];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const res = await apiFetch<{ enquiryId: string; message: string }>('/api/v1/public/contact', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim(),
          organization: organization.trim(),
          subject: subject.trim(),
          message: message.trim(),
        }),
      });
      setSuccess(`${res.message} (Reference: ${res.enquiryId})`);
      setName('');
      setEmail('');
      setOrganization('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Unable to send your enquiry right now.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      <section className="lg:col-span-5 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-5">
        <div>
          <h2 className="text-xl font-bold text-navy-900">Contact Channels</h2>
          <p className="text-xs text-slate-500 mt-1">
            Official business contact details managed through Tavlori CMS Site Settings.
          </p>
        </div>

        <div className="space-y-3 text-sm text-slate-700">
          {channels.map((ch) => {
            const Icon = ch.icon;
            return (
              <div key={ch.label} className="rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 flex items-start gap-3">
                <Icon className="h-4 w-4 text-indigoStudio-600 shrink-0 mt-1" aria-hidden="true" />
                <div className="space-y-0.5 min-w-0">
                  <p className="text-xs font-bold text-navy-900">{ch.label}</p>
                  {ch.href ? (
                    <a
                      href={ch.href}
                      className="inline-block text-xs sm:text-sm font-medium text-indigoStudio-700 hover:text-indigoStudio-800 hover:underline break-all"
                    >
                      {ch.text}
                    </a>
                  ) : (
                    <p className="text-xs sm:text-sm text-slate-600 break-words">{ch.text}</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs space-y-5">
        <div>
          <h2 className="text-xl font-bold text-navy-900">Send an Enquiry</h2>
          <p className="text-xs text-slate-500 mt-1">
            School pilots, institutional partnerships, or product questions go directly to our CMS inbox.
          </p>
        </div>

        {error && (
          <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 flex items-start gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900 flex items-start gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="contact-name" className="block font-semibold text-slate-700 mb-1">Full Name *</label>
              <input
                id="contact-name"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label htmlFor="contact-email" className="block font-semibold text-slate-700 mb-1">Work / School Email *</label>
              <input
                id="contact-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="contact-org" className="block font-semibold text-slate-700 mb-1">School / Organization (optional)</label>
              <input
                id="contact-org"
                type="text"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
            <div>
              <label htmlFor="contact-subject" className="block font-semibold text-slate-700 mb-1">Subject *</label>
              <input
                id="contact-subject"
                type="text"
                required
                minLength={3}
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
            </div>
          </div>

          <div>
            <label htmlFor="contact-message" className="block font-semibold text-slate-700 mb-1">Message * (min 10 characters)</label>
            <textarea
              id="contact-message"
              rows={5}
              required
              minLength={10}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="How can the Tavlori team help you?"
              className="w-full rounded-xl border border-slate-300 px-3 py-2"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-indigoStudio-600 px-5 py-2.5 font-semibold text-white hover:bg-indigoStudio-700 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              {submitting ? 'Sending...' : 'Send Enquiry'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
