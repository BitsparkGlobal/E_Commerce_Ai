'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { apiClient } from '@/services/api-client';

export function GoogleAuthButton({ label = 'Continue with Google' }: { label?: string }) {
  const [loading, setLoading] = useState(false);

  const handleClick = async () => {
    setLoading(true);
    try {
      const { data } = await apiClient.get<{ data: { configured: boolean; url?: string } }>('/auth/google');
      if (data.data?.url) {
        window.location.href = data.data.url;
      } else {
        toast.info('Google sign-in is not configured in this environment.');
      }
    } catch {
      toast.info('Google sign-in is not configured yet. Set GOOGLE_CLIENT_ID in backend .env.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button type="button" variant="outline" fullWidth onClick={handleClick} disabled={loading}>
      <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14A11.995 11.995 0 0 0 12 24Z"
        />
        <path
          fill="#FBBC05"
          d="M5.28 14.24a7.17 7.17 0 0 1 0-4.48V6.62H1.29a11.995 11.995 0 0 0 0 10.76l3.99-3.14Z"
        />
        <path
          fill="#EA4335"
          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0A11.995 11.995 0 0 0 1.29 6.62l3.99 3.14C6.23 6.86 8.88 4.75 12 4.75Z"
        />
      </svg>
      <span>{label}</span>
    </Button>
  );
}
