import { type RouteConfig, index, layout, route } from '@react-router/dev/routes';

export default [
  layout('layouts/home-layout.tsx', [index('routes/home.tsx')]),
  layout('layouts/auth-layout.tsx', [
    route('auth/login', 'routes/auth/login.tsx'),
    route('auth/logout', 'routes/auth/logout.tsx'),
  ]),
  layout('layouts/dashboard-layout.tsx', [
    route('dashboard', 'routes/dashboard/admin/overview.tsx'),
    route('dashboard/overview', 'routes/dashboard/employee/overview.tsx'),
    route('dashboard/admin/apel', 'routes/admin-apel.tsx'),
    route('dashboard/users', 'routes/dashboard/admin/users.tsx'),
    route('dashboard/users/:slug', 'routes/dashboard/admin/user-detail.tsx'),
    route('dashboard/surveys', 'routes/dashboard/admin/surveys.tsx'),
    route('dashboard/survey', 'routes/dashboard/employee/survey.tsx'),
  ]),
] satisfies RouteConfig;
