import { createApelAudioResponse } from '@/lib/apel-audio.server';
import { getApelSessionAudioMeta } from '@/lib/apel.server';

import { authMiddleware, authUserContext } from '@/middleware/auth.server';

import type { Route } from './+types/apel-audio';

export const middleware: Route.MiddlewareFunction[] = [authMiddleware];

export async function loader({ request, params, context }: Route.LoaderArgs) {
  const currentUser = context.get(authUserContext);
  const isAdmin = currentUser.role === 'admin';
  const meta = await getApelSessionAudioMeta(params.id, { includeDrafts: isAdmin });

  if (!meta) {
    return new Response('Rekaman audio tidak ditemukan.', { status: 404 });
  }

  return createApelAudioResponse(request, meta.audioKey, meta.audioMimeType, meta.audioName);
}
