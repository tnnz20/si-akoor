import { redirect } from 'react-router';

import { SETTINGS_LINKS } from '@/constants/navigation';

export function loader() {
  return redirect(SETTINGS_LINKS.profile.href);
}
