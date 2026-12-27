'use client';

import { ArrowRight } from 'lucide-react';
import type { ButtonHTMLAttributes } from 'react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/primitives';

interface SubmitButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
  label: string;
}

export function SubmitButton({ loading, label, disabled, ...props }: SubmitButtonProps) {
  return (
    <Button
      type="submit"
      fullWidth
      disabled={disabled || loading}
      className="group"
      {...props}
    >
      {loading ? (
        <>
          <Spinner />
          <span>Please wait...</span>
        </>
      ) : (
        <>
          <span>{label}</span>
          <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
        </>
      )}
    </Button>
  );
}
