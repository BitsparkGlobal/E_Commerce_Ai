'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'motion/react';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';
import { AnimatedInput } from '@/components/auth/AnimatedInput';
import { SubmitButton } from '@/components/auth/SubmitButton';
import { Alert } from '@/components/ui/alert';
import { AUTH_ROUTES } from '@/config/brand.config';
import { MOTION_DURATION, MOTION_EASE } from '@/config/motion.config';
import { authApi } from '@/features/auth/api/auth.api';
import { forgotPasswordSchema } from '@/features/auth/schemas/auth.schemas';
import { extractErrorMessage } from '@/lib/errors';

type Values = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(forgotPasswordSchema) });

  const onSubmit = async (values: Values) => {
    try {
      const res = await authApi.forgotPassword(values.email);
      setSubmittedMsg(res.message);
      if (res.challengeId) {
        router.push(
          `${AUTH_ROUTES.verifyOtp}?purpose=PASSWORD_RESET&challengeId=${encodeURIComponent(res.challengeId)}&email=${encodeURIComponent(values.email)}`,
        );
      } else {
        toast.success(res.message);
      }
    } catch (error: unknown) {
      toast.error(extractErrorMessage(error, 'Unable to process request right now.'));
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: MOTION_DURATION.smooth, ease: MOTION_EASE.entrance }}
      className="space-y-6"
    >
      <Link href={AUTH_ROUTES.login} className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
      </Link>
      <div className="space-y-1.5">
        <h1 className="text-[30px] font-medium tracking-[var(--tracking-tight)] text-foreground">Forgot password</h1>
        <p className="text-[15px] text-muted-foreground">Enter your email address and we will send you a 6-digit recovery code.</p>
      </div>
      {submittedMsg && <Alert variant="success">{submittedMsg}</Alert>}
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <AnimatedInput label="Email address" type="email" autoComplete="email" placeholder="you@example.com" error={errors.email?.message} {...register('email')} />
        <SubmitButton label="Send recovery code" loading={isSubmitting} />
      </form>
    </motion.div>
  );
}
