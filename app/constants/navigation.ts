import type { UserRole } from '@/db/schema/schema';
import type { NavLinkItem } from '~/types/layout';

export const TOP_NAV_LINKS: NavLinkItem[] = [
  { label: 'Fitur', href: '/#fitur' },
  { label: 'Modul', href: '/#keunggulan' },
  { label: 'Pratinjau', href: '/#mockup-dashboard' },
  { label: 'Simulasi', href: '/#simulator' },
  { label: 'FAQ', href: '/#faq' },
];

export const DASHBOARD_LINKS = {
  overview: { label: 'Ringkasan', href: '/dashboard' },
  employeeOverview: { label: 'Ringkasan', href: '/dashboard/overview' },
  survey: { label: 'Survei Kepuasan', href: '/dashboard/survey' },
  adminSurveys: { label: 'Hasil Survei', href: '/dashboard/surveys' },
  apel: { label: 'Kelola Apel', href: '/dashboard/apel' },
  employeeApel: { label: 'Daftar Apel', href: '/dashboard/apel' },
  users: { label: 'Kelola Pengguna', href: '/dashboard/users' },
} as const;

export function getDefaultDashboardPath(role: UserRole): string {
  return role === 'admin' ? DASHBOARD_LINKS.overview.href : DASHBOARD_LINKS.employeeOverview.href;
}

export const SETTINGS_LINKS = {
  root: { label: 'Pengaturan Akun', href: '/settings' },
  profile: { label: 'Profil Akun', href: '/settings/profile' },
  password: { label: 'Kata Sandi & Keamanan', href: '/settings/password' },
} as const;

export const NAV_LINKS: NavLinkItem[] = [
  ...TOP_NAV_LINKS,
  { label: 'Portal Pegawai', href: '/auth/login' },
];
