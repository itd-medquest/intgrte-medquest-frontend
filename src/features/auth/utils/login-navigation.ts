import {
  canAccessView,
  accessibleHome,
  validRouteIdentifier,
  workspaceLocation,
  workspacePath,
} from '@/lib/workspace-navigation';
import type { Actor } from '@/types';

export const LOGIN_PATH = '/login';
const localOrigin = 'https://intgrte.invalid';
const defaultDestination = workspacePath('recap', 'dashboard');

/** Only allow existing workspace routes, never an external or executable URL. */
function workspaceDestination(value: string | null | undefined) {
  if (!value?.startsWith('/') || value.startsWith('//') || /[\\\u0000-\u0020]/.test(value))
    return null;
  try {
    const url = new URL(value, localOrigin);
    if (url.origin !== localOrigin) return null;
    const location = workspaceLocation(url.pathname);
    if (!location) return null;
    const base = workspacePath(location.module, location.view);
    const suffix = url.pathname.slice(base.length);
    if (
      suffix &&
      !(
        location.module === 'recap' &&
        ['imports', 'receipts'].includes(location.view) &&
        suffix.startsWith('/') &&
        validRouteIdentifier(suffix.slice(1))
      )
    )
      return null;
    return { path: `${url.pathname}${url.search}${url.hash}`, location };
  } catch {
    return null;
  }
}

export function loginPath(returnTo?: string, reason?: 'session-expired') {
  const destination = workspaceDestination(returnTo);
  const params = new URLSearchParams();
  if (destination && destination.path !== defaultDestination) params.set('next', destination.path);
  if (reason) params.set('reason', reason);
  return params.size ? `${LOGIN_PATH}?${params}` : LOGIN_PATH;
}

export function destinationAfterLogin(returnTo: string | null | undefined, actor: Actor) {
  const destination = workspaceDestination(returnTo);
  if (!destination) return accessibleHome(actor) ?? defaultDestination;
  return canAccessView(actor, destination.location.view, destination.location.module)
    ? destination.path
    : (accessibleHome(actor, destination.location.module) ?? defaultDestination);
}
