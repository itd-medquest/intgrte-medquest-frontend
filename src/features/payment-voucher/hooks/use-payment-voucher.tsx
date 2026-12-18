'use client';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useWorkspace } from '@/components/common/workspace-context';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { loadPV } from '../services/payment-voucher-api';
import type { PVSnapshot, Person } from '../types';

type Store = {
  state: PVSnapshot;
  directory: Person[];
  mutate: <T>(work: () => Promise<T>) => Promise<T>;
  reload: () => Promise<void>;
  storageError: string;
  saving: boolean;
  companies: PVSnapshot['companies'];
  approvers: PVSnapshot['approvers'];
};
const Context = createContext<Store | null>(null);
export function PaymentVoucherProvider({ children }: { children: ReactNode }) {
  const { actor } = useWorkspace();
  const [state, setState] = useState<PVSnapshot | null>(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const generation = useRef(0);
  const mutation = useRef(false);
  const abort = useRef<AbortController | null>(null);
  const reload = useCallback(async () => {
    const request = ++generation.current;
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    try {
      const next = await loadPV(controller.signal);
      if (request === generation.current && !controller.signal.aborted) {
        setState(next);
        setError('');
      }
    } catch (failure) {
      if (!controller.signal.aborted && request === generation.current)
        setError(failure instanceof Error ? failure.message : 'Data PV belum dapat dimuat.');
    }
  }, []);
  useEffect(() => {
    // Only obsolete PV prototype keys are removed; operational records are never stored here.
    try {
      for (const key of Object.keys(localStorage))
        if (
          key.startsWith('intgrte.pv-prototype.v1:') ||
          key === 'intgrte.pv-prototype.assignments.v1'
        )
          localStorage.removeItem(key);
    } catch {
      /* Backend storage works independently of browser storage. */
    }
    setState(null);
    void reload();
    const focus = () => {
      if (!document.hidden && !mutation.current) void reload();
    };
    const interval = setInterval(focus, 15000);
    window.addEventListener('focus', focus);
    return () => {
      generation.current++;
      abort.current?.abort();
      clearInterval(interval);
      window.removeEventListener('focus', focus);
    };
  }, [actor.id, reload]);
  const mutate = useCallback(
    async <T,>(work: () => Promise<T>): Promise<T> => {
      if (mutation.current) throw new Error('Perubahan sebelumnya sedang disimpan.');
      mutation.current = true;
      setSaving(true);
      generation.current++;
      abort.current?.abort();
      try {
        const result = await work();
        await reload();
        return result;
      } finally {
        mutation.current = false;
        setSaving(false);
      }
    },
    [reload],
  );
  if (!state)
    return error ? (
      <Alert variant="destructive">
        <AlertDescription>
          {error}
          <Button
            variant="outline"
            onClick={() => {
              void reload();
            }}
          >
            Coba lagi
          </Button>
        </AlertDescription>
      </Alert>
    ) : (
      <Skeleton className="h-96" />
    );
  return (
    <Context.Provider
      value={{
        state,
        directory: state.directory.filter((person) => person.id === actor.id),
        mutate,
        reload,
        storageError: error,
        saving,
        companies: state.companies,
        approvers: state.approvers,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function usePaymentVoucher() {
  const value = useContext(Context);
  if (!value) throw new Error('Payment Voucher requires its provider.');
  return value;
}
