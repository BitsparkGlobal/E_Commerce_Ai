import Link from 'next/link';
import { Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AUTH_ROUTES } from '@/config/brand.config';

export default function SessionExpiredPage() {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-background px-6 text-center">
      <Clock className="h-10 w-10 text-accent" />
      <h1 className="mt-4 text-[32px] font-medium tracking-[var(--tracking-tight)] text-foreground">
        Session expired
      </h1>
      <p className="mt-2 max-w-sm text-[15px] text-muted-foreground">
        For your security, your session has ended. Sign in again to continue where you left off.
      </p>
      <Button asChild className="mt-6">
        <Link href={AUTH_ROUTES.login}>Sign in again</Link>
      </Button>
    </div>
  );
}
