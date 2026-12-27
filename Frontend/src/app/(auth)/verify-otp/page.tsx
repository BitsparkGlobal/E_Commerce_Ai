'use client';

import { motion } from 'motion/react';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { toast } from 'sonner';
import { CountdownTimer } from '@/components/auth/CountdownTimer';
import { OTPInput } from '@/components/auth/OTPInput';
import { SubmitButton } from '@/components/auth/SubmitButton';
import { Alert } from '@/components/ui/alert';
import { AUTH_ROUTES } from '@/config/brand.config';
import { authApi } from '@/features/auth/api/auth.api';
import { extractErrorMessage } from '@/lib/errors';

function VerifyOtpInner() {
  const router = useRouter();
  const params = useSearchParams();
  const purpose = (params.get('purpose') as 'PASSWORD_RESET' | 'EMAIL_VERIFICATION') || 'PASSWORD_RESET';
  const [challengeId, setChallengeId] = useState(params.get('challengeId') || '');
  const email = params.get('email') || '';
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(60);

  const handleVerify = async (submitted?: string) => {
    const finalCode = submitted || code;
    if (finalCode.length !== 6 || !challengeId) return;
    setLoading(true);
    setError(null);
    try {
      const res = await authApi.verifyOtp({ challengeId, code: finalCode, purpose });
      router.push(res.redirectTo || AUTH_ROUTES.login);
    } catch (err: unknown) {
      setError(extractErrorMessage(err, 'Invalid verification code.'));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!email) return;
    try {
      const res = await authApi.forgotPassword(email);
      if (res.challengeId) setChallengeId(res.challengeId);
      setCooldown(60);
      setCode('');
      toast.success('Recovery code resent.');
    } catch (err: unknown) {
      toast.error(extractErrorMessage(err, 'Please wait before resending.'));
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <Link href={AUTH_ROUTES.login} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
      </Link>
      <div className="space-y-1.5">
        <h1 className="text-[30px] font-medium tracking-[var(--tracking-tight)] text-foreground">Enter verification code</h1>
        <p className="text-[15px] text-muted-foreground">
          We sent a 6-digit code to <strong className="font-medium text-foreground">{email || 'your email'}</strong>.
        </p>
      </div>
      {error && <Alert variant="error">{error}</Alert>}
      <form onSubmit={(e) => { e.preventDefault(); void handleVerify(); }} className="space-y-5">
        <OTPInput value={code} onChange={setCode} onComplete={(c) => void handleVerify(c)} disabled={loading} error={Boolean(error)} />
        <div className="flex items-center justify-between text-[12px] text-muted-foreground">
          <span>Expires in <CountdownTimer seconds={300} /></span>
          {cooldown > 0 ? (
            <span>Resend in <CountdownTimer seconds={cooldown} onComplete={() => setCooldown(0)} /></span>
          ) : (
            <button type="button" onClick={handleResend} className="font-medium text-foreground hover:underline">Resend code</button>
          )}
        </div>
        <SubmitButton label="Verify code" loading={loading} disabled={code.length !== 6} />
      </form>
    </motion.div>
  );
}

export default function VerifyOtpPage() {
  return (
    <Suspense fallback={<div className="text-sm text-muted-foreground">Loading...</div>}>
      <VerifyOtpInner />
    </Suspense>
  );
}
