import { NavLink } from 'react-router';

import { cn } from '@/lib/utils';

import { SETTINGS_LINKS } from '@/constants/navigation';

import { KeyRound, LogOut, UserRound } from 'lucide-react';

interface SettingsSidebarProps {
  onRequestLogout: () => void;
  className?: string;
}

const SETTINGS_NAV_ITEMS = [
  {
    to: SETTINGS_LINKS.profile.href,
    label: SETTINGS_LINKS.profile.label,
    mobileLabel: 'Profil',
    icon: UserRound,
  },
  {
    to: SETTINGS_LINKS.password.href,
    label: SETTINGS_LINKS.password.label,
    mobileLabel: 'Kata Sandi',
    icon: KeyRound,
  },
] as const;

export function SettingsSidebar({ onRequestLogout, className }: SettingsSidebarProps) {
  return (
    <aside className={cn('w-full space-y-6', className)}>
      <nav
        aria-label="Navigasi Pengaturan Mobile"
        className="flex flex-wrap items-center gap-2 md:hidden"
      >
        {SETTINGS_NAV_ITEMS.map(({ to, mobileLabel, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end
            className={({ isActive }) =>
              cn(
                'focus-visible:outline-ring flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors focus-visible:outline-2',
                isActive
                  ? 'border-accent-amber/60 bg-accent-amber/20 font-bold text-neutral-900'
                  : 'border-rule bg-paper-card text-neutral-700 hover:bg-neutral-100'
              )
            }
          >
            <Icon aria-hidden="true" className="size-3.5 shrink-0" />
            <span className="whitespace-nowrap">{mobileLabel}</span>
          </NavLink>
        ))}
        <button
          type="button"
          onClick={onRequestLogout}
          className="focus-visible:outline-ring flex shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50/70 px-3 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 focus-visible:outline-2"
        >
          <LogOut aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="whitespace-nowrap">Keluar</span>
        </button>
      </nav>

      <div className="hidden space-y-6 md:block">
        <div>
          <h2 className="text-2xs text-ink-muted px-3 font-bold tracking-wider uppercase">
            Pengaturan Pengguna
          </h2>
          <ul className="mt-2 space-y-1">
            {SETTINGS_NAV_ITEMS.map(({ to, label, icon: Icon }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end
                  className={({ isActive }) =>
                    cn(
                      'focus-visible:outline-ring flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs transition-colors focus-visible:outline-2 sm:text-sm',
                      isActive
                        ? 'bg-accent-amber/20 font-bold text-neutral-900'
                        : 'font-medium text-neutral-700 hover:bg-neutral-100 hover:text-neutral-900'
                    )
                  }
                >
                  <Icon aria-hidden="true" className="size-4 shrink-0" />
                  <span>{label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </div>

        <div className="border-rule border-t pt-4">
          <h2 className="text-2xs text-ink-muted px-3 font-bold tracking-wider uppercase">
            Sesi & Keamanan
          </h2>
          <div className="mt-2">
            <button
              type="button"
              onClick={onRequestLogout}
              className="focus-visible:outline-ring flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50 focus-visible:outline-2 sm:text-sm"
            >
              <LogOut aria-hidden="true" className="size-4 shrink-0" />
              <span>Keluar dari Akun</span>
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
