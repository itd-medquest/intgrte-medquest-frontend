import { api } from '@/services/api-client';

export type UserProfile = {
  name: string;
  employeeCode: string | null;
  image: string | null;
  version: number;
};
export const profileChanged = 'intgrte:profile-changed';
export const getProfile = (signal?: AbortSignal) => api<UserProfile>('/profile', { signal });
export async function saveProfile(input: {
  employeeCode?: string;
  image?: string | null;
  expectedVersion: number;
}) {
  const result = await api<UserProfile>('/profile', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
  window.dispatchEvent(new Event(profileChanged));
  return result;
}
