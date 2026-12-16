import type { PVView } from '@/features/payment-voucher/types';
export type View =
  | PVView
  | 'pvHome'
  | 'dashboard'
  | 'imports'
  | 'receipts'
  | 'users'
  | 'settings'
  | 'audit'
  | 'account'
  | 'notifications';

export type ModuleId = 'recap' | 'command';
export type WorkspaceRoutes = {
  prefix: string;
  pages: Partial<Record<View, string>>;
};
