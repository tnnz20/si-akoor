import { type RouteConfig, index, layout, route } from '@react-router/dev/routes';

export default [
  layout('layouts/home-layout.tsx', [index('routes/home.tsx'), route('login', 'routes/login.tsx')]),
  layout('layouts/dashboard-layout.tsx', [
    route('dashboard', 'routes/dashboard.tsx'),
    route('dashboard/admin/apel', 'routes/admin-apel.tsx'),
    route('dashboard/survey', 'routes/survey.tsx'),
  ]),
] satisfies RouteConfig;
