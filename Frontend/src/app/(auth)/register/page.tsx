'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'motion/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';
import { AnimatedInput } from '@/components/auth/AnimatedInput';
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { PasswordStrength } from '@/components/auth/PasswordStrength';
import { SubmitButton } from '@/components/auth/SubmitButton';
import { Alert } from '@/components/ui/alert';
import { CustomSelect } from '@/components/ui/custom-select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Divider } from '@/components/ui/primitives';
import { AUTH_ROUTES } from '@/config/brand.config';
import { MOTION_EASE } from '@/config/motion.config';
import { authApi } from '@/features/auth/api/auth.api';
import { registerSchema } from '@/features/auth/schemas/auth.schemas';
import { extractErrorMessage } from '@/lib/errors';

type RegisterValues = z.input<typeof registerSchema>;

const COUNTRY_CODES = ['+1', '+44', '+49', '+33', '+92', '+971', '+61', '+81'];

export default function RegisterPage() {
  const router = useRouter();
  const [countryCode, setCountryCode] = useState('+1');
  const [formError, setFormError] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
      acceptTerms: false,
    },
  });

  const passwordValue = useWatch({ control, name: 'password' }) || '';

  const onSubmit = async (values: RegisterValues) => {
    setFormError(null);
    try {
      const fullPhone = values.phone?.trim() ? `${countryCode} ${values.phone.trim()}` : undefined;
      const res = await authApi.register({
        firstName: values.firstName,
        lastName: values.lastName,
        email: values.email,
        phone: fullPhone,
        password: values.password,
        acceptTerms: Boolean(values.acceptTerms),
      });
      toast.success('Account created. Check your email for the verification code.');
      router.push(res.redirectTo);
    } catch (error: unknown) {
      setFormError(extractErrorMessage(error, 'Registration failed. Please try again.'));
    }
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-[24px] leading-[1.2] font-semibold tracking-[var(--tracking-tight)] text-[#141414]">
          Create account
        </h1>
        <p className="text-[13.5px] text-[#525252]">
          Join FORME to manage your orders and security preferences.
        </p>
      </div>

      {formError && <Alert variant="error">{formError}</Alert>}

      <motion.form
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.05, ease: MOTION_EASE.entrance }}
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-3"
        noValidate
      >
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <AnimatedInput label="First name" autoComplete="given-name" placeholder="Ari" error={errors.firstName?.message} {...register('firstName')} />
          <AnimatedInput label="Last name" autoComplete="family-name" placeholder="Chen" error={errors.lastName?.message} {...register('lastName')} />
        </div>

        <AnimatedInput label="Email address" type="email" autoComplete="email" placeholder="you@example.com" error={errors.email?.message} {...register('email')} />

        <div className="space-y-1">
          <Label htmlFor="phone">
            Phone number <span className="font-normal text-[#666666]">(optional)</span>
          </Label>
          <div className="flex gap-2">
            <CustomSelect
              ariaLabel="Country code"
              value={countryCode}
              onChange={setCountryCode}
              className="w-[88px] shrink-0"
              options={COUNTRY_CODES.map((code) => ({ value: code, label: code }))}
            />
            <Input id="phone" type="tel" placeholder="555 010 2020" {...register('phone')} />
          </div>
        </div>

        <PasswordInput label="Password" autoComplete="new-password" placeholder="Minimum 15 characters" error={errors.password?.message} {...register('password')} />
        <PasswordStrength password={passwordValue} />
        <PasswordInput label="Confirm password" autoComplete="new-password" placeholder="Repeat your password" error={errors.confirmPassword?.message} {...register('confirmPassword')} />

        <div className="space-y-1 pt-0.5">
          <label className="flex cursor-pointer items-start gap-2 text-[12px] leading-relaxed text-[#525252]">
            <input type="checkbox" className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-primary" {...register('acceptTerms')} />
            <span>
              I agree to the <strong className="font-medium text-[#141414]">Terms of Service</strong> and{' '}
              <strong className="font-medium text-[#141414]">Privacy Policy</strong>.
            </span>
          </label>
          {errors.acceptTerms && <p role="alert" className="text-[11.5px] text-destructive">{errors.acceptTerms.message}</p>}
        </div>

        <SubmitButton label="Create account" loading={isSubmitting} />
      </motion.form>

      <Divider label="OR" />
      <GoogleAuthButton label="Sign up with Google" />

      <p className="text-center text-[13px] text-[#525252]">
        Already have an account?{' '}
        <Link href={AUTH_ROUTES.login} className="font-semibold text-[#141414] underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
