import { Link, Outlet } from 'react-router';

import { Button } from '@/components/ui/button';
import { Toaster } from '@/components/ui/sonner';

import { ArrowLeft } from 'lucide-react';

export default function AuthLayout() {
  return (
    <div className="bg-brand-mesh flex min-h-dvh flex-col font-sans text-neutral-800 antialiased selection:bg-amber-300 selection:text-neutral-900">
      <header className="flex w-full items-center justify-start px-4 pt-4 sm:px-8 sm:pt-6">
        <Button
          asChild
          variant="outline"
          className="h-auto rounded-full border-neutral-200/90 bg-white/90 px-4 py-2 text-xs font-semibold text-neutral-800 shadow-xs backdrop-blur-xs transition-colors hover:bg-white hover:text-neutral-900 sm:text-sm"
        >
          <Link to="/">
            <ArrowLeft className="size-4" aria-hidden="true" />
            <span>Kembali ke Beranda</span>
          </Link>
        </Button>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6">
        <Outlet />
      </main>

      <Toaster position="bottom-right" richColors />
    </div>
  );
}
