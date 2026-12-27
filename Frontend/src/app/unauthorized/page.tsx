import Link from 'next/link';
import { ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AUTH_ROUTES } from '@/config/brand.config';

export default function UnauthorizedPage() {
  return (
    <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-background px-6 text-center">
      <ShieldAlert className="h-10 w-10 text-destructive" />
      <h1 className="mt-4 text-[32px] font-medium tracking-[var(--tracking-tight)] text-foreground">
        Access denied
      </h1>
      <p className="mt-2 max-w-sm text-[15px] text-muted-foreground">
        You do not have permission to view this page. Contact an administrator if you believe this is an error.
      </p>
      <div className="mt-6 flex gap-3">
        <Button asChild>
          <Link href={AUTH_ROUTES.account}>Go to account</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href={AUTH_ROUTES.login}>Sign in</Link>
        </Button>
      </div>
    </div>
  );
}
