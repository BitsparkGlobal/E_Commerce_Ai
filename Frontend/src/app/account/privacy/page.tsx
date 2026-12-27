'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { apiClient } from '@/services/api-client';
import { toast } from 'sonner';

type ConsentState = 'loading' | 'ready' | 'error';

export default function AccountPrivacyPage() {
  const [status, setStatus] = useState<ConsentState>('loading');
  const [emailMarketing, setEmailMarketing] = useState<boolean | null>(null);
  const [smsMarketing, setSmsMarketing] = useState<boolean | null>(null);
  const [savingChannel, setSavingChannel] = useState<'EMAIL' | 'SMS' | null>(null);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const retryLoad = useCallback(() => {
    setStatus('loading');
    setReloadNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    apiClient
      .get('/account/consents')
      .then((res) => {
        if (cancelled) return;
        const d = res.data?.data ?? res.data;
        if (!d || typeof d !== 'object') {
          setStatus('error');
          return;
        }
        setEmailMarketing(Boolean(d.marketingEmailConsent));
        setSmsMarketing(Boolean(d.marketingSmsConsent));
        setLastUpdated(d.updatedAt ? String(d.updatedAt) : null);
        setStatus('ready');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [reloadNonce]);

  async function toggleConsent(channel: 'EMAIL' | 'SMS', granted: boolean) {
    if (status !== 'ready' || savingChannel !== null) return;
    setSavingChannel(channel);
    try {
      const res = await apiClient.patch('/account/consents', { channel, granted });
      const d = res.data?.data ?? res.data;
      if (channel === 'EMAIL') {
        setEmailMarketing(typeof d?.marketingEmailConsent === 'boolean' ? d.marketingEmailConsent : granted);
      } else {
        setSmsMarketing(typeof d?.marketingSmsConsent === 'boolean' ? d.marketingSmsConsent : granted);
      }
      setLastUpdated(new Date().toISOString());
      toast.success(`${channel} marketing consent ${granted ? 'granted' : 'withdrawn'}`);
    } catch {
      toast.error('Please sign in to update consent preferences.');
    } finally {
      setSavingChannel(null);
    }
  }

  return (
    <div className="min-h-screen bg-[#faf9f7] px-4 py-12">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/account" className="text-[13px] text-[#737373] hover:text-[#171717]">← Account</Link>
          <Link href="/shop" className="text-[16px] font-bold tracking-[0.2em] text-[#171717]">FORME</Link>
        </div>
        <div className="space-y-5 rounded-3xl border border-[#ececea] bg-white p-6 shadow-sm">
          <div>
            <h1 className="text-[22px] font-semibold text-[#171717]">Privacy &amp; Consent</h1>
            <p className="text-[13px] text-[#737373]">
              Persisted append-only consent audit trail. Transactional updates remain independent.
            </p>
          </div>

          {status === 'loading' ? (
            <div className="rounded-2xl border border-[#ececea] p-6 text-center text-[13px] text-[#737373]">
              Loading your saved consent preferences…
            </div>
          ) : status === 'error' ? (
            <div className="space-y-3 rounded-2xl border border-[#fecaca] bg-[#fef2f2] p-5 text-center text-[13px] text-[#b91c1c]">
              <p>Could not load consent preferences. Please sign in or retry.</p>
              <button
                type="button"
                onClick={retryLoad}
                className="rounded-full bg-[#171717] px-4 py-1.5 text-[12px] font-medium text-white"
              >
                Retry
              </button>
            </div>
          ) : (
            <div className="space-y-3 text-[13px]">
              <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-[#ececea] p-4">
                <div>
                  <div className="font-medium text-[#171717]">Marketing Emails</div>
                  <div className="text-[12px] text-[#737373]">Collection launches and member offers</div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(emailMarketing)}
                  disabled={savingChannel !== null}
                  onChange={(e) => void toggleConsent('EMAIL', e.target.checked)}
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-[#ececea] p-4">
                <div>
                  <div className="font-medium text-[#171717]">Marketing SMS</div>
                  <div className="text-[12px] text-[#737373]">Optional SMS promotions (never inferred)</div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(smsMarketing)}
                  disabled={savingChannel !== null}
                  onChange={(e) => void toggleConsent('SMS', e.target.checked)}
                />
              </label>
              {lastUpdated && (
                <p className="text-right text-[11px] text-[#737373]">
                  Last confirmed: {new Date(lastUpdated).toLocaleString()}
                </p>
              )}
            </div>
          )}

          <div className="rounded-2xl bg-[#f9f9f7] p-4 text-[12px] text-[#555]">
            You may request a data export or profile anonymization at any time. Required financial and order records are retained in anonymized form for accounting integrity.
          </div>
        </div>
      </div>
    </div>
  );
}
