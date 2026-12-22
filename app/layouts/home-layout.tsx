import { Outlet, data } from 'react-router';

import { getAuthUser } from '@/lib/session.server';

import { Footer } from '@/components/layout/footer';
import { Navbar } from '@/components/layout/navbar';
import { Toaster } from '@/components/ui/sonner';

import { getDefaultDashboardPath } from '@/constants/navigation';

import type { Route } from './+types/home-layout';

export async function loader({ request }: Route.LoaderArgs) {
  const authResult = await getAuthUser(request);
  const payload = {
    dashboardPath: authResult ? getDefaultDashboardPath(authResult.user.role) : null,
  };

  if (authResult?.headers) {
    return data(payload, { headers: authResult.headers });
  }

  return payload;
}

export default function HomeLayout({ loaderData }: Route.ComponentProps) {
  return (
    <div className="bg-brand-mesh flex min-h-dvh flex-col justify-between font-sans text-neutral-800 antialiased selection:bg-amber-300 selection:text-neutral-900">
      <Navbar dashboardPath={loaderData.dashboardPath} />
      <div className="flex-1">
        <Outlet />
      </div>
      <Footer />
      <Toaster
        position="bottom-right"
        richColors
        offset={{ bottom: 64 }}
        mobileOffset={{ bottom: 64 }}
      />
    </div>
  );
}
