'use client';

import { useWorkspace } from '@/components/common/workspace-context';
import { PasswordForm } from './password-form';
import { ProfileForm } from './profile-form';

export function AccountPage() {
  const { run } = useWorkspace();
  return (
    <div className="flex w-full max-w-2xl flex-col gap-6">
      <ProfileForm />
      <PasswordForm run={run} />
    </div>
  );
}
