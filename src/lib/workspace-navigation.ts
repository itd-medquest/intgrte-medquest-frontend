import { effectiveAccess, hasMenu } from './access';
import { easyRecapRoutes } from '@/features/easyrecap/routes';
import { commandRoutes } from '@/features/command/routes';
import type { Actor } from '@/types';
import type { ModuleId, View, WorkspaceRoutes } from '@/types/navigation';

const routes: Record<ModuleId, WorkspaceRoutes> = {
  recap: easyRecapRoutes,
  command: commandRoutes,
};
const views: View[] = [
  'dashboard',
  'imports',
  'receipts',
  'users',
  'settings',
  'audit',
  'account',
  'notifications',
];

export function workspacePath(module: ModuleId, view: View) {
  const workspace = routes[module].pages[view] ? routes[module] : routes.recap;
  return `${workspace.prefix}/${workspace.pages[view]}`;
}

export function workspaceLocation(pathname: string): { module: ModuleId; view: View } | null {
  const [, prefix, segment] = pathname.split('/');
  const module = prefix === 'easyrecap' ? 'recap' : prefix === 'command' ? 'command' : null;
  if (!module) return null;
  const view = views.find((view) => routes[module].pages[view] === segment);
  return view ? { module, view } : null;
}

export function canAccessView(actor: Actor, view: View, module: ModuleId = 'recap') {
  if (!routes[module].pages[view]) return false;
  if (view === 'account' || view === 'notifications')
    return effectiveAccess(actor).some(
      (grant) => grant.workspace === module && grant.menus.length > 0,
    );
  return hasMenu(actor, `${module}.${view}`);
}
export function accessibleHome(actor: Actor, preferred?: ModuleId) {
  const grants = effectiveAccess(actor);
  const grant =
    grants.find((value) => value.workspace === preferred && value.menus.length) ??
    grants.find((value) => value.menus.length);
  const view = grant?.menus.find((menu) => canAccessView(actor, menu, grant.workspace));
  return grant && view ? workspacePath(grant.workspace, view) : null;
}

export const validRouteIdentifier = (value: string) => /^[a-zA-Z0-9_-]{1,100}$/.test(value);
