'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';
import { PasswordInput } from '@/components/auth/PasswordInput';
import { PasswordStrength } from '@/components/auth/PasswordStrength';
import { SubmitButton } from '@/components/auth/SubmitButton';
import { authApi } from '@/features/auth/api/auth.api';
import { changePasswordSchema } from '@/features/auth/schemas/auth.schemas';
import { extractErrorMessage } from '@/lib/errors';

type Values = z.infer<typeof changePasswordSchema>;

export default function ChangePasswordPage() {
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(changePasswordSchema) });

  const pw = useWatch({ control, name: 'newPassword' }) || '';

  const onSubmit = async (values: Values) => {
    try {
      await authApi.changePassword({
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
      toast.success('Password updated. Other sessions have been signed out.');
      reset();
    } catch (err: unknown) {
      toast.error(extractErrorMessage(err, 'Unable to change password.'));
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[26px] leading-tight font-medium tracking-[-0.025em] text-[var(--admin-text-primary)]">
          Change Password
        </h1>
        <p className="mt-1 text-[13.5px] text-[var(--admin-text-secondary)]">
          Other active sessions will be signed out after your password is updated.
        </p>
      </div>

      <div className="admin-card max-w-lg p-6">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <PasswordInput
            label="Current password"
            autoComplete="current-password"
            error={errors.currentPassword?.message}
            {...register('currentPassword')}
          />
          <PasswordInput
            label="New password"
            autoComplete="new-password"
            error={errors.newPassword?.message}
            {...register('newPassword')}
          />
          <PasswordStrength password={pw} />
          <PasswordInput
            label="Confirm new password"
            autoComplete="new-password"
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />
          <div className="pt-1">
            <SubmitButton label="Update password" loading={isSubmitting} />
          </div>
        </form>
      </div>
    </div>
  );
}
