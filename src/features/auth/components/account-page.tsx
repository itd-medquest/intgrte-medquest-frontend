'use client';

import { NotificationSettings } from '@/features/notifications/components/notification-settings';
import { useNotificationState } from '@/features/notifications/components/notification-provider';
import { useWorkspace } from '@/components/common/workspace-context';
import { PasswordForm } from './password-form';
import { ProfileForm } from './profile-form';

export function AccountPage() {
  const { run, canAccess } = useWorkspace();
  const { approvals } = useNotificationState();
  return (
    <div className="flex w-full max-w-2xl flex-col gap-6">
      <ProfileForm />
      {approvals && !canAccess('settings') && <NotificationSettings />}
      <PasswordForm run={run} />
    </div>
  );
}
