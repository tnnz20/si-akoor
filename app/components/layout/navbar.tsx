import { useEffect, useRef, useState } from 'react';

import { Link, useLocation } from 'react-router';
import { TOP_NAV_LINKS } from '~/constants/navigation';

import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';

import { ArrowLeft, ArrowRight, Menu } from 'lucide-react';

function BrandMark() {
  return (
    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-neutral-900 shadow-md transition-transform group-hover:rotate-6">
      <svg
        className="h-5 w-5 text-white"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="2.2"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z"
        />
      </svg>
    </div>
  );
}

export function Navbar() {
  const location = useLocation();
  const isLoginPage = location.pathname === '/login';
  const [mobileOpen, setMobileOpen] = useState(false);
  const closingViaNavRef = useRef(false);

  useEffect(() => {
    const rafId = requestAnimationFrame(() => setMobileOpen(false));
    return () => cancelAnimationFrame(rafId);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(min-width: 768px)');
    const handleViewportChange = (event: MediaQueryListEvent) => {
      if (event.matches) {
        closingViaNavRef.current = true;
        setMobileOpen(false);
      }
    };

    mediaQuery.addEventListener('change', handleViewportChange);
    return () => mediaQuery.removeEventListener('change', handleViewportChange);
  }, []);

  const handleOpenChange = (open: boolean) => {
    if (open) {
      closingViaNavRef.current = false;
    }
    setMobileOpen(open);
  };

  const handleDrawerLinkClick = () => {
    closingViaNavRef.current = true;
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-4 z-50 flex justify-center px-4">
      <nav className="glass-pill flex items-center gap-5 rounded-full p-2 pr-2 pl-2.5 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.08)] transition-[background-color,box-shadow] duration-300 sm:gap-8">
        {/* Logo brand (gambar saja) */}
        <Link
          to="/"
          className="group flex shrink-0 items-center"
          aria-label="Beranda Si Akoor DPRD Tapin"
        >
          <BrandMark />
        </Link>

        {/* Navigation links (desktop) */}
        <div className="hidden shrink-0 items-center gap-5 text-sm font-medium text-neutral-600 sm:gap-6 md:flex lg:gap-7">
          {TOP_NAV_LINKS.map((item) => (
            <Link
              key={item.label}
              to={item.href}
              className="whitespace-nowrap transition-colors hover:text-neutral-900"
            >
              {item.label}
            </Link>
          ))}
        </div>

        {/* Action button + mobile drawer trigger */}
        <div className="flex shrink-0 items-center gap-1.5">
          {isLoginPage ? (
            <Button
              asChild
              className="h-auto cursor-pointer rounded-full bg-neutral-900 px-4 py-2 text-xs font-semibold whitespace-nowrap text-white shadow transition-[transform,background-color,box-shadow] hover:-translate-y-0.5 hover:bg-neutral-800 hover:shadow-lg active:translate-y-0 sm:px-5 sm:text-sm"
            >
              <Link to="/">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                <span>Beranda</span>
              </Link>
            </Button>
          ) : (
            <Button
              asChild
              className="h-auto cursor-pointer rounded-full bg-neutral-900 px-5 py-2 text-xs font-semibold whitespace-nowrap text-white shadow transition-[transform,background-color,box-shadow] hover:-translate-y-0.5 hover:bg-neutral-800 hover:shadow-lg active:translate-y-0 sm:text-sm"
            >
              <Link to="/login">Masuk</Link>
            </Button>
          )}

          <Sheet open={mobileOpen} onOpenChange={handleOpenChange}>
            <SheetTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Buka menu navigasi"
                className="h-9 w-9 cursor-pointer rounded-full text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900 md:hidden"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </Button>
            </SheetTrigger>

            <SheetContent
              side="right"
              overlayClassName="md:hidden"
              onCloseAutoFocus={(event) => {
                if (closingViaNavRef.current) {
                  event.preventDefault();
                  closingViaNavRef.current = false;
                }
              }}
              className="bg-paper flex w-5/6 max-w-xs flex-col justify-between border-neutral-200/90 p-6 md:hidden"
            >
              <div>
                <SheetHeader className="border-b border-neutral-200/70 pb-4 text-left">
                  <div className="flex items-center gap-2.5">
                    <BrandMark />
                    <div>
                      <SheetTitle className="text-base font-bold text-neutral-900">
                        Si Akoor
                      </SheetTitle>
                      <SheetDescription className="text-xs text-neutral-500">
                        Sekretariat DPRD Kab. Tapin
                      </SheetDescription>
                    </div>
                  </div>
                </SheetHeader>

                <nav aria-label="Navigasi mobile" className="mt-2 flex flex-col">
                  {TOP_NAV_LINKS.map((item) => (
                    <Link
                      key={item.label}
                      to={item.href}
                      onClick={handleDrawerLinkClick}
                      className="border-b border-neutral-200/70 py-3 text-sm font-semibold whitespace-nowrap text-neutral-700 transition-colors duration-150 hover:text-neutral-900"
                    >
                      {item.label}
                    </Link>
                  ))}
                </nav>
              </div>

              <div className="border-t border-neutral-200/70 pt-4">
                {isLoginPage ? (
                  <Button
                    asChild
                    className="h-auto w-full cursor-pointer rounded-full bg-neutral-900 px-5 py-3 text-sm font-semibold whitespace-nowrap text-white shadow transition-colors hover:bg-neutral-800"
                  >
                    <Link to="/" onClick={handleDrawerLinkClick}>
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                      <span>Kembali ke Beranda</span>
                    </Link>
                  </Button>
                ) : (
                  <Button
                    asChild
                    className="h-auto w-full cursor-pointer rounded-full bg-neutral-900 px-5 py-3 text-sm font-semibold whitespace-nowrap text-white shadow transition-colors hover:bg-neutral-800"
                  >
                    <Link to="/login" onClick={handleDrawerLinkClick}>
                      <span>Masuk ke Portal Si Akoor</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </Button>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </nav>
    </header>
  );
}
