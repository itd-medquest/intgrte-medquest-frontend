import type { WorkspaceGrant } from '@/lib/access';
export type Actor = {
  id: string;
  name: string;
  email: string;
  role: string;
  active: boolean;
  createdAt?: string;
  access?: WorkspaceGrant[];
  accessVersion?: number;
};

export type Branch = {
  id: string;
  name: string;
  centerId: string;
  accurateDatabaseId: string;
  accurateBranchId: string;
  active: boolean;
};
