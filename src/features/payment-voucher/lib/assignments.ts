import { hasMenu } from '@/lib/access';
import type { Actor } from '@/types';
import type { View } from '@/types/navigation';
import { pvViews, type PVView } from '../types';
export const pvApprovalsChanged = 'intgrte:pv-approvals-changed';
export const pvAccessChanged = 'intgrte:pv-access-changed';
export function isPVView(view: View | string): view is PVView {
  return pvViews.some((value) => value === view);
}
export function hasPVAccess(actor: Pick<Actor, 'id' | 'role' | 'access'>, view?: PVView) {
  return view
    ? hasMenu(actor, `recap.${view}`)
    : pvViews.some((view) => hasMenu(actor, `recap.${view}`));
}
