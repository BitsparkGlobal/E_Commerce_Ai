'use client';

import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { motion } from 'motion/react';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRef, type ReactNode } from 'react';
import { Logo } from '@/components/ui/logo';
import { BRAND_CONFIG } from '@/config/brand.config';
import { MOTION_DURATION, MOTION_EASE } from '@/config/motion.config';

gsap.registerPlugin(useGSAP);

export function AuthLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const asideRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (prefersReduced) return;

      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.from('.auth-frame', {
        opacity: 0,
        scale: 0.985,
        duration: 0.65,
      })
        .from(
          '.auth-editorial-item',
          {
            opacity: 0,
            y: 14,
            duration: 0.55,
            stagger: 0.08,
          },
          '-=0.45',
        )
        .from(
          '.auth-pillar-item',
          {
            opacity: 0,
            y: 10,
            duration: 0.4,
            stagger: 0.06,
          },
          '-=0.3',
        );
    },
    { scope: asideRef },
  );

  return (
    <div className="flex min-h-[100dvh] w-full flex-col bg-surface lg:grid lg:grid-cols-[44%_56%] xl:grid-cols-[46%_54%]">
      {/* Left Desktop Editorial Brand Panel — High-contrast luxury minimal */}
      <aside
        ref={asideRef}
        aria-label="FORME brand overview"
        className="relative hidden flex-col justify-between overflow-hidden px-10 py-8 lg:flex xl:px-14 xl:py-10"
        style={{
          background:
            'linear-gradient(160deg, #f6f3ed 0%, #efeae1 55%, #e8e1d5 100%)',
        }}
      >
        {/* Subtle hairline frame */}
        <div
          aria-hidden="true"
          className="auth-frame pointer-events-none absolute top-6 right-6 bottom-6 left-6 border border-[#c9c1b4]/60 xl:top-8 xl:right-8 xl:bottom-8 xl:left-8"
        />

        {/* Top Wordmark */}
        <div className="auth-editorial-item relative z-10 p-3">
          <Link href="/" className="inline-flex items-center">
            <Logo size="md" />
          </Link>
        </div>

        {/* Centered Editorial Statement */}
        <div className="relative z-10 max-w-sm space-y-3.5 p-3">
          <p className="auth-editorial-item text-[11px] font-semibold tracking-[0.18em] text-[#7c6244] uppercase">
            Atelier · Autumn / Winter
          </p>
          <h2 className="auth-editorial-item text-[clamp(1.35rem,1.1rem+0.9vw,1.9rem)] leading-[1.24] font-normal tracking-[-0.02em] text-[#141414]">
            {BRAND_CONFIG.editorialStatement}
          </h2>
          <p className="auth-editorial-item text-[13.5px] leading-[1.6] text-[#4a4640]">
            {BRAND_CONFIG.editorialSubtext}
          </p>
        </div>

        {/* Bottom Compact Brand Pillars */}
        <div className="relative z-10 grid grid-cols-1 gap-2 border-t border-[#cec6b9]/80 p-3 pt-4">
          {BRAND_CONFIG.authHighlights.map((item) => (
            <div
              key={item.label}
              className="auth-pillar-item flex items-center gap-2.5 text-[12.5px] text-[#3a3631]"
            >
              <span className="font-mono text-[10.5px] font-semibold text-[#7c6244]">
                {item.label}
              </span>
              <span>{item.text}</span>
            </div>
          ))}
        </div>
      </aside>

      {/* Right Authentication Surface */}
      <div className="flex flex-1 flex-col bg-surface">
        {/* Compact Responsive Header */}
        <header className="flex h-[var(--header-height)] items-center justify-between px-5 sm:px-8 lg:justify-end lg:px-10">
          <Link href="/" className="lg:hidden">
            <Logo size="sm" />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#525252] transition hover:text-[#141414]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to shop</span>
          </Link>
        </header>

        {/* Centered Compact Form Container */}
        <main className="mx-auto flex w-full max-w-[var(--form-width)] flex-1 flex-col justify-center px-5 py-6 sm:px-4 lg:py-8">
          <motion.div
            key={pathname}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: MOTION_DURATION.smooth, ease: MOTION_EASE.entrance }}
          >
            {children}
          </motion.div>
        </main>

        {/* Compact High-Contrast Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle px-5 py-3.5 text-[11.5px] text-[#525252] sm:px-8 lg:px-10">
          <span>{BRAND_CONFIG.copyright}</span>
          <a
            href={`mailto:${BRAND_CONFIG.supportEmail}`}
            className="font-medium text-[#3f3f3f] transition hover:text-[#141414]"
          >
            {BRAND_CONFIG.supportEmail}
          </a>
        </footer>
      </div>
    </div>
  );
}
