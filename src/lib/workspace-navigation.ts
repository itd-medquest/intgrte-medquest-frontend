import { hasPVAccess, isPVView } from '@/features/payment-voucher/lib/assignments';
import { pvViews } from '@/features/payment-voucher/types';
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
  'pvHome',
  ...pvViews,
];

export function workspacePath(module: ModuleId, view: View) {
  const workspace = routes[module].pages[view] ? routes[module] : routes.recap;
  return `${workspace.prefix}/${workspace.pages[view]}`;
}

export function workspaceLocation(pathname: string): { module: ModuleId; view: View } | null {
  const [, prefix, ...segments] = pathname.split('/');
  const segment = segments.join('/');
  const module = prefix === 'easyrecap' ? 'recap' : prefix === 'command' ? 'command' : null;
  if (!module) return null;
  const view = views.find(
    (view) =>
      routes[module].pages[view] === segment ||
      (['imports', 'receipts'].includes(view) && routes[module].pages[view] === segments[0]),
  );
  return view ? { module, view } : null;
}

export function canAccessView(actor: Actor, view: View, module: ModuleId = 'recap') {
  if (!routes[module].pages[view]) return false;
  if (isPVView(view)) return module === 'recap' && hasPVAccess(actor, view);
  if (view === 'pvHome') return module === 'recap' && hasPVAccess(actor);
  if (view === 'account' || view === 'notifications')
    return (
      effectiveAccess(actor).some(
        (grant) => grant.workspace === module && grant.menus.length > 0,
      ) ||
      (module === 'recap' && hasPVAccess(actor))
    );
  return hasMenu(actor, `${module}.${view}`);
}
export function accessibleHome(actor: Actor, preferred?: ModuleId) {
  const grants = effectiveAccess(actor);
  const grant =
    grants.find((value) => value.workspace === preferred && value.menus.length) ??
    grants.find((value) => value.menus.length);
  const view = grant?.menus.find((menu) => canAccessView(actor, menu, grant.workspace));
  const pv = pvViews.find((view) => hasPVAccess(actor, view));
  return grant && view
    ? workspacePath(grant.workspace, view)
    : pv
      ? workspacePath('recap', pv)
      : null;
}

export const validRouteIdentifier = (value: string) => /^[a-zA-Z0-9_-]{1,100}$/.test(value);

export function accessibleModules(actor: Actor): ModuleId[] {
  return (['recap', 'command'] as const).filter(
    (module) =>
      effectiveAccess(actor).some(
        (grant) => grant.workspace === module && grant.menus.length > 0,
      ) ||
      (module === 'recap' && hasPVAccess(actor)),
  );
}
