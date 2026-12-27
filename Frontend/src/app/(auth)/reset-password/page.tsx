'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'motion/react';
import { CheckCircle2 } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import type { z } from 'zod';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { PasswordStrength } from '@/components/auth/PasswordStrength';
import { SubmitButton } from '@/components/auth/SubmitButton';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { AUTH_ROUTES } from '@/config/brand.config';
import { authApi } from '@/features/auth/api/auth.api';
import { resetPasswordSchema } from '@/features/auth/schemas/auth.schemas';
import { extractErrorMessage } from '@/lib/errors';

type Values = z.infer<typeof resetPasswordSchema>;

function ResetPasswordInner() {
  const params = useSearchParams();
  const token = params.get('token') || '';
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(resetPasswordSchema) });

  const pw = useWatch({ control, name: 'newPassword' }) || '';

  const onSubmit = async (values: Values) => {
    setError(null);
    if (!token) {
      setError('Missing or invalid password recovery grant.');
      return;
    }
    try {
      await authApi.resetPassword({ resetToken: token, newPassword: values.newPassword });
      setDone(true);
    } catch (err: unknown) {
      setError(extractErrorMessage(err, 'Unable to reset password.'));
    }
  };

  if (done) {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="space-y-5 text-center">
        <CheckCircle2 className="mx-auto h-11 w-11 text-success" />
        <div className="space-y-1">
          <h1 className="text-[28px] font-medium tracking-[var(--tracking-tight)] text-foreground">Password updated</h1>
          <p className="text-[15px] text-muted-foreground">All previous sessions were signed out for your protection.</p>
        </div>
        <Button asChild fullWidth>
          <Link href={AUTH_ROUTES.login}>Sign in with new password</Link>
        </Button>
      </motion.div>
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-[30px] font-medium tracking-[var(--tracking-tight)] text-foreground">Reset password</h1>
        <p className="text-[15px] text-muted-foreground">Choose a strong new password of at least 15 characters.</p>
      </div>
      {error && <Alert variant="error">{error}</Alert>}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <PasswordInput label="New password" autoComplete="new-password" error={errors.newPassword?.message} {...register('newPassword')} />
        <PasswordStrength password={pw} />
        <PasswordInput label="Confirm new password" autoComplete="new-password" error={errors.confirmPassword?.message} {...register('confirmPassword')} />
        <SubmitButton label="Update password" loading={isSubmitting} />
      </form>
    </motion.div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="text-sm text-muted-foreground">Loading...</div>}>
      <ResetPasswordInner />
    </Suspense>
  );
}
