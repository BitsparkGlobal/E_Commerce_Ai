'use client';

import { motion } from 'motion/react';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { toast } from 'sonner';
import { CountdownTimer } from '@/components/auth/CountdownTimer';
import { OTPInput } from '@/components/auth/OTPInput';
import { SubmitButton } from '@/components/auth/SubmitButton';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { AUTH_ROUTES } from '@/config/brand.config';
import { authApi } from '@/features/auth/api/auth.api';
import { extractErrorMessage } from '@/lib/errors';

function VerifyEmailInner() {
  const router = useRouter();
  const params = useSearchParams();
  const [challengeId, setChallengeId] = useState(params.get('challengeId') || '');
  const email = params.get('email') || '';
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(60);

  const handleVerify = async (submittedCode?: string) => {
    const finalCode = submittedCode || code;
    if (finalCode.length !== 6) return;
    if (!challengeId) {
      setError('Missing verification challenge. Please resend a new code.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await authApi.verifyEmail({ challengeId, code: finalCode });
      setVerified(true);
      toast.success('Email verified successfully.');
    } catch (err: unknown) {
      setError(extractErrorMessage(err, 'Invalid or expired verification code.'));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!email) return;
    try {
      const res = await authApi.resendVerification(email);
      if (res.challengeId) setChallengeId(res.challengeId);
      setCooldown(60);
      setCode('');
      setError(null);
      toast.success('A new verification code has been sent.');
    } catch (err: unknown) {
      toast.error(extractErrorMessage(err, 'Please wait before requesting a new code.'));
    }
  };

  if (verified) {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="space-y-5 text-center">
        <CheckCircle2 className="mx-auto h-11 w-11 text-success" />
        <div className="space-y-1">
          <h1 className="text-[28px] font-medium tracking-[var(--tracking-tight)] text-foreground">Email verified</h1>
          <p className="text-[15px] text-muted-foreground">Your FORME account is active and ready to sign in.</p>
        </div>
        <Button fullWidth onClick={() => router.push(AUTH_ROUTES.login)}>
          Continue to sign in
        </Button>
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <Link href={AUTH_ROUTES.login} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
      </Link>
      <div className="space-y-1.5">
        <h1 className="text-[30px] font-medium tracking-[var(--tracking-tight)] text-foreground">Verify your email</h1>
        <p className="text-[15px] text-muted-foreground">
          Enter the 6-digit code sent to <strong className="font-medium text-foreground">{email || 'your email'}</strong>.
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
        <SubmitButton label="Verify email" loading={loading} disabled={code.length !== 6} />
      </form>
    </motion.div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="text-sm text-muted-foreground">Loading...</div>}>
      <VerifyEmailInner />
    </Suspense>
  );
}
