import type { WorkspaceGrant } from '@/lib/access';
export type CreateUserInput = {
  name: string;
  email: string;
  password: string;
  role: string;
  access?: WorkspaceGrant[];
};
export type UpdateUserInput = {
  role: string;
  active: boolean;
  access?: WorkspaceGrant[];
  accessVersion?: number;
};
