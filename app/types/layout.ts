import type { DashboardUnit } from '@/constants/dashboard';

export interface NavLinkItem {
  label: string;
  href: string;
}

export interface DashboardOutletContext {
  unit: DashboardUnit;
}
