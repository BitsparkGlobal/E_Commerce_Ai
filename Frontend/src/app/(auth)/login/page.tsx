'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'motion/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';
import { AnimatedInput } from '@/components/auth/AnimatedInput';
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { SubmitButton } from '@/components/auth/SubmitButton';
import { Alert } from '@/components/ui/alert';
import { Divider } from '@/components/ui/primitives';
import { AUTH_ROUTES } from '@/config/brand.config';
import { MOTION_EASE } from '@/config/motion.config';
import { authApi } from '@/features/auth/api/auth.api';
import { loginSchema } from '@/features/auth/schemas/auth.schemas';
import { extractErrorMessage } from '@/lib/errors';

type LoginValues = z.input<typeof loginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', rememberMe: false },
  });

  const onSubmit = async (values: LoginValues) => {
    setFormError(null);
    try {
      const result = await authApi.login({
        email: values.email,
        password: values.password,
        rememberMe: Boolean(values.rememberMe),
      });

      if ('requiresEmailVerification' in result) {
        toast.info('Please verify your email address to continue.');
        router.push(result.redirectTo);
        return;
      }

      if ('requiresMfa' in result) {
        sessionStorage.setItem('forme_mfa_token', result.mfaToken);
        router.push(AUTH_ROUTES.twoFactor);
        return;
      }

      toast.success(`Welcome back, ${result.user.firstName}.`);
      router.push(result.redirectTo);
      router.refresh();
    } catch (error: unknown) {
      setFormError(
        extractErrorMessage(error, 'Unable to sign in. Check your credentials and try again.'),
      );
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="text-[24px] leading-[1.2] font-semibold tracking-[var(--tracking-tight)] text-[#141414] sm:text-[26px]">
          Welcome back
        </h1>
        <p className="text-[13.5px] text-[#525252]">
          Sign in to your FORME account to continue.
        </p>
      </div>

      {formError && <Alert variant="error">{formError}</Alert>}

      <motion.form
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.05, ease: MOTION_EASE.entrance }}
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-3.5"
        noValidate
      >
        <AnimatedInput
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          error={errors.email?.message}
          {...register('email')}
        />

        <div className="space-y-2">
          <div className="relative">
            <PasswordInput
              label="Password"
              autoComplete="current-password"
              placeholder="Enter your password"
              error={errors.password?.message}
              {...register('password')}
            />
            <Link
              href={AUTH_ROUTES.forgotPassword}
              className="absolute top-0 right-0 text-[12px] font-medium text-[#525252] underline-offset-4 transition hover:text-[#141414] hover:underline"
            >
              Forgot password?
            </Link>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-[#525252] select-none">
            <input
              type="checkbox"
              className="h-3.5 w-3.5 rounded-[4px] border-input accent-primary"
              {...register('rememberMe')}
            />
            <span>Keep me signed in</span>
          </label>
        </div>

        <div className="pt-0.5">
          <SubmitButton label="Sign in" loading={isSubmitting} />
        </div>
      </motion.form>

      <Divider label="OR" />

      <GoogleAuthButton />

      <p className="text-center text-[13px] text-[#525252]">
        New to FORME?{' '}
        <Link
          href={AUTH_ROUTES.register}
          className="font-semibold text-[#141414] underline-offset-4 transition hover:underline"
        >
          Create account
        </Link>
      </p>
    </div>
  );
}
