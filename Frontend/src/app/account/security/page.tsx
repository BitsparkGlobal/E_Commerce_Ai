'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import Image from 'next/image';
import { useState } from 'react';
import { toast } from 'sonner';
import { OTPInput } from '@/components/auth/OTPInput';
import { StatusBadge } from '@/components/admin/data-display/EmptyState';
import { authApi } from '@/features/auth/api/auth.api';
import { extractErrorMessage } from '@/lib/errors';

export default function AccountSecurityPage() {
  const qc = useQueryClient();
  const { data: user } = useQuery({ queryKey: ['auth', 'me'], queryFn: authApi.me });
  const { data: activity } = useQuery({
    queryKey: ['auth', 'activity'],
    queryFn: authApi.getSecurityActivity,
  });

  const [setupData, setSetupData] = useState<{ secret: string; qrCodeDataUrl: string } | null>(
    null,
  );
  const [totpCode, setTotpCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);

  const startSetup = async () => {
    const res = await authApi.setupTwoFactor();
    setSetupData({ secret: res.secret, qrCodeDataUrl: res.qrCodeDataUrl });
  };

  const confirmSetup = async () => {
    try {
      const res = await authApi.confirmTwoFactor(totpCode);
      setRecoveryCodes(res.recoveryCodes);
      setSetupData(null);
      setTotpCode('');
      void qc.invalidateQueries({ queryKey: ['auth', 'me'] });
      void qc.invalidateQueries({ queryKey: ['auth', 'activity'] });
      toast.success('Two-factor authentication enabled.');
    } catch (err: unknown) {
      toast.error(extractErrorMessage(err, 'Invalid authenticator code.'));
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[26px] leading-tight font-medium tracking-[-0.025em] text-[var(--admin-text-primary)]">
          Account Security
        </h1>
        <p className="mt-1 text-[13.5px] text-[var(--admin-text-secondary)]">
          Protect your account with authenticator-based 2FA and review recent security activity.
        </p>
      </div>

      <section className="admin-card space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--admin-surface-secondary)]">
              <ShieldCheck
                className={`h-5 w-5 ${
                  user?.mfaEnabled ? 'text-[var(--admin-green)]' : 'text-[var(--admin-text-muted)]'
                }`}
              />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[15px] font-medium text-[var(--admin-text-primary)]">
                  Two-factor authentication (TOTP)
                </h2>
                <StatusBadge
                  label={user?.mfaEnabled ? 'Enabled' : 'Disabled'}
                  tone={user?.mfaEnabled ? 'green' : 'neutral'}
                />
              </div>
              <p className="text-[12.5px] text-[var(--admin-text-secondary)]">
                {user?.mfaEnabled
                  ? `${activity?.remainingRecoveryCodes ?? 0} recovery codes remaining`
                  : 'Add an extra layer of protection to your account.'}
              </p>
            </div>
          </div>
          {!user?.mfaEnabled && !setupData && (
            <button
              type="button"
              onClick={startSetup}
              className="cursor-pointer rounded-full bg-[#202024] px-4 py-2 text-[12.5px] font-medium text-white transition hover:bg-[#101012]"
            >
              Enable 2FA
            </button>
          )}
        </div>

        {setupData && (
          <div className="space-y-4 border-t border-[var(--admin-divider)] pt-4">
            <p className="text-[12.5px] text-[var(--admin-text-secondary)]">
              Scan this QR code in Google Authenticator, Authy, or 1Password, then enter the
              6-digit code:
            </p>
            <Image
              src={setupData.qrCodeDataUrl}
              alt="TOTP QR code"
              width={144}
              height={144}
              unoptimized
              className="h-36 w-36 rounded-2xl border border-[var(--admin-border)] p-1.5"
            />
            <p className="font-mono text-[12px] text-[var(--admin-text-muted)]">
              Manual key: {setupData.secret}
            </p>
            <div className="max-w-xs space-y-3">
              <OTPInput value={totpCode} onChange={setTotpCode} />
              <button
                type="button"
                onClick={confirmSetup}
                className="h-10 w-full cursor-pointer rounded-full bg-[#202024] text-[12.5px] font-medium text-white transition hover:bg-[#101012]"
              >
                Confirm & enable 2FA
              </button>
            </div>
          </div>
        )}

        {recoveryCodes && (
          <div className="space-y-2 rounded-2xl bg-[var(--admin-surface-secondary)] p-4">
            <p className="text-[12.5px] font-medium text-[var(--admin-text-primary)]">
              Save these one-time recovery codes securely:
            </p>
            <div className="grid grid-cols-2 gap-2 font-mono text-[12px]">
              {recoveryCodes.map((c) => (
                <div
                  key={c}
                  className="rounded-lg border border-[var(--admin-border)] bg-white px-2.5 py-1.5 text-center"
                >
                  {c}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-[15px] font-medium text-[var(--admin-text-primary)]">
          Recent security events
        </h2>
        <div className="admin-card divide-y divide-[var(--admin-divider)]">
          {(activity?.events ?? []).length === 0 ? (
            <p className="p-5 text-[13px] text-[var(--admin-text-secondary)]">
              No security events recorded yet.
            </p>
          ) : (
            activity?.events.map((ev) => (
              <div key={ev.id} className="flex items-center justify-between px-5 py-3.5 text-[13px]">
                <span className="font-medium text-[var(--admin-text-primary)]">{ev.type}</span>
                <span className="text-[var(--admin-text-muted)]">
                  {new Date(ev.createdAt).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
