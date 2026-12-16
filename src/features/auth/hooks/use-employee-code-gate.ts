'use client';
import { useRef, useState } from 'react';
import { getProfile, type UserProfile } from '../services/profile.service';

/** Resume the original signature action only after the employee code has been saved. */
export function useEmployeeCodeGate(onError: (message: string) => void) {
  const pending = useRef<(() => Promise<void>) | null>(null);
  const busy = useRef(false);
  const [checking, setChecking] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  async function run(action: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    setChecking(true);
    try {
      const current = await getProfile();
      if (!current.employeeCode) {
        pending.current = action;
        setProfile(current);
        return;
      }
      pending.current = null;
      setProfile(null);
      await action();
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Persetujuan belum tersimpan.');
    } finally {
      busy.current = false;
      setChecking(false);
    }
  }
  return {
    run,
    checking,
    profile,
    dismiss: () => {
      pending.current = null;
      setProfile(null);
    },
    resume: () => {
      const action = pending.current;
      if (action) void run(action);
    },
  };
}
