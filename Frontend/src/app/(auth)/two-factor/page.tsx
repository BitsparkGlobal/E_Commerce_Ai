'use client';

import { motion } from 'motion/react';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { AnimatedInput } from '@/components/auth/AnimatedInput';
import { OTPInput } from '@/components/auth/OTPInput';
import { SubmitButton } from '@/components/auth/SubmitButton';
import { Alert } from '@/components/ui/alert';
import { AUTH_ROUTES } from '@/config/brand.config';
import { authApi } from '@/features/auth/api/auth.api';
import { extractErrorMessage } from '@/lib/errors';

export default function TwoFactorPage() {
  const router = useRouter();
  const [useRecovery, setUseRecovery] = useState(false);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (submitted?: string) => {
    const finalCode = submitted || code;
    const mfaToken = sessionStorage.getItem('forme_mfa_token');
    if (!mfaToken) {
      setError('Two-factor session expired. Please sign in again.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await authApi.verifyTwoFactor({ mfaToken, code: finalCode });
      sessionStorage.removeItem('forme_mfa_token');
      toast.success('Verification complete.');
      router.push(res.redirectTo);
      router.refresh();
    } catch (err: unknown) {
      setError(extractErrorMessage(err, 'Invalid authentication code.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <Link href={AUTH_ROUTES.login} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
      </Link>
      <div className="space-y-1.5">
        <h1 className="text-[30px] font-medium tracking-[var(--tracking-tight)] text-foreground">Two-factor authentication</h1>
        <p className="text-[15px] text-muted-foreground">
          {useRecovery ? 'Enter one of your single-use recovery codes.' : 'Enter the 6-digit code from your authenticator app.'}
        </p>
      </div>
      {error && <Alert variant="error">{error}</Alert>}
      <form onSubmit={(e) => { e.preventDefault(); void handleSubmit(); }} className="space-y-5">
        {useRecovery ? (
          <AnimatedInput label="Recovery code" placeholder="XXXXX-XXXXX" value={code} onChange={(e) => setCode(e.target.value)} />
        ) : (
          <OTPInput value={code} onChange={setCode} onComplete={(c) => void handleSubmit(c)} disabled={loading} error={Boolean(error)} />
        )}
        <SubmitButton label="Verify & sign in" loading={loading} disabled={!code} />
      </form>
      <button
        type="button"
        onClick={() => { setUseRecovery((u) => !u); setCode(''); }}
        className="text-[13px] font-medium text-foreground hover:underline"
      >
        {useRecovery ? 'Use authenticator app' : 'Use recovery code'}
      </button>
    </motion.div>
  );
}
