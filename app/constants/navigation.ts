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
  survey: { label: 'Survei Kepuasan', href: '/dashboard/survey' },
  apel: { label: 'Kelola Apel', href: '/dashboard/admin/apel' },
} as const;

export const NAV_LINKS: NavLinkItem[] = [
  ...TOP_NAV_LINKS,
  { label: 'Portal Pegawai', href: '/auth/login' },
];
