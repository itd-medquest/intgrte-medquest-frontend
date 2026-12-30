'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { pvAccessChanged, pvApprovalsChanged } from '@/features/payment-voucher/lib/assignments';
import { workspacePath } from '@/lib/workspace-navigation';
import {
  getApprovals,
  enablePush,
  disablePush,
  supportsPush,
  type ApprovalAlert,
} from '../services/approval-alerts';

function chime(context: AudioContext) {
  for (const [delay, hz] of [
    [0, 660],
    [0.13, 880],
  ]) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const at = context.currentTime + delay;
    oscillator.frequency.value = hz;
    gain.gain.setValueAtTime(0.001, at);
    gain.gain.exponentialRampToValueAtTime(0.09, at + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.28);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(at);
    oscillator.stop(at + 0.3);
  }
}

export function useApprovalAlerts(actorId: string | undefined) {
  const [taskStatus, setTaskStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [items, setItems] = useState<ApprovalAlert[]>([]);
  const [key, setKey] = useState<string | null>(null);
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();
  const open = useCallback(() => router.push(workspacePath('recap', 'pvApprovals')), [router]);
  const connected = useRef(false);
  const audio = useRef<AudioContext | null>(null);
  const refresh = useRef(() => {});
  const preference = 'intgrte.approval-push.' + actorId;
  useEffect(() => {
    if (!actorId) return;
    const controller = new AbortController();
    const { signal } = controller;
    const seenKey = 'intgrte.approval-seen.' + actorId;
    const toastId = 'approval-' + actorId;
    let first = true;
    connected.current = false;
    let loading = false;
    let pendingSound = false;
    let previous: string[] = [];
    try {
      previous = JSON.parse(sessionStorage.getItem(seenKey) ?? '[]');
    } catch {
      /* Storage may be disabled. */
    }
    function unlock() {
      if (!window.AudioContext) return;
      if (audio.current?.state === 'running') return;
      audio.current ??= new AudioContext();
      const context = audio.current;
      void context
        .resume()
        .then(() => {
          if (pendingSound && !signal.aborted) {
            chime(context);
            pendingSound = false;
          }
        })
        .catch(() => {});
    }
    window.addEventListener('pointerdown', unlock, { signal });
    window.addEventListener('keydown', unlock, { signal });
    async function read() {
      if (loading || document.hidden || signal.aborted) return;
      loading = true;
      try {
        const { items: next, publicKey } = await getApprovals(signal);
        if (signal.aborted || !Array.isArray(next)) return;
        setTaskStatus('ready');
        setItems(next);
        if (next.length && !supportsPush())
          setError(
            'Notifikasi perangkat memerlukan HTTPS dan browser yang mendukung Web Push. Di iPhone, buka Intgrte dari Layar Utama.',
          );
        else setError('');
        const supported = supportsPush();
        setKey(supported ? publicKey : null);
        let subscribed = false;
        try {
          subscribed =
            supported &&
            Notification.permission === 'granted' &&
            localStorage.getItem(preference) === 'on';
        } catch {
          /* optional */
        }
        if (!subscribed || !publicKey) {
          connected.current = false;
          setActive(false);
        }
        if (!connected.current && subscribed && publicKey) {
          try {
            await enablePush(publicKey);
            connected.current = true;
            setActive(true);
          } catch {
            subscribed = false;
            setActive(false);
            setError('Notifikasi perangkat gagal tersambung. Coba aktifkan kembali.');
          }
        }
        if (signal.aborted) return;
        const added = next.filter((item) => !previous.includes(item.id));
        if (!next.length) {
          toast.dismiss(toastId);
          pendingSound = false;
        }
        // A subscribed browser already presents incoming alerts through the OS.
        if (added.length && (first || !connected.current)) {
          toast.info(added.length + ' tugas persetujuan PV menunggu Anda', {
            id: toastId,
            description: added[0].number + ' · ' + added[0].role,
            action: { label: 'Buka Approval', onClick: open },
            duration: 8000,
            closeButton: true,
          });
          if (audio.current?.state === 'running') chime(audio.current);
          else pendingSound = true;
        }
        previous = next.map((item) => item.id);
        try {
          sessionStorage.setItem(seenKey, JSON.stringify(previous));
        } catch {
          /* in-memory fallback */
        }
        first = false;
      } catch {
        if (!signal.aborted) {
          setTaskStatus('error');
          setError('Tugas approval belum dapat dimuat.');
        }
      } finally {
        loading = false;
      }
    }
    refresh.current = () => void read();
    void read();
    window.addEventListener(pvApprovalsChanged, read, { signal });
    window.addEventListener(pvAccessChanged, read, { signal });
    window.addEventListener('online', read, { signal });
    window.addEventListener(
      'storage',
      (event) => {
        if (event.key === preference) void read();
      },
      { signal },
    );
    document.addEventListener('visibilitychange', read, { signal });
    window.addEventListener('focus', read, { signal });
    navigator.serviceWorker?.addEventListener(
      'message',
      (event) => {
        if (event.data?.type === 'approval-push') {
          if (event.ports[0]) {
            const canPlay = audio.current?.state === 'running' && document.hasFocus();
            if (canPlay && audio.current) chime(audio.current);
            event.ports[0].postMessage(canPlay);
          }
          void read();
        }
      },
      { signal },
    );
    return () => {
      controller.abort();
      toast.dismiss(toastId);
      void audio.current?.close();
      audio.current = null;
    };
  }, [actorId, open, preference]);

  async function toggle() {
    if (!key || busy) return;
    setBusy(true);
    try {
      if (active) await disablePush();
      else await enablePush(key);
      localStorage.setItem(preference, active ? 'off' : 'on');
      connected.current = !active;
      setActive(!active);
      toast.success(
        active
          ? 'Notifikasi perangkat dinonaktifkan.'
          : 'Notifikasi perangkat aktif, termasuk saat tab ditutup.',
      );
    } catch {
      toast.error(
        Notification.permission === 'denied'
          ? 'Izinkan notifikasi Intgrte di pengaturan browser.'
          : 'Pengaturan notifikasi gagal disimpan. Coba lagi.',
      );
    } finally {
      setBusy(false);
    }
  }
  return {
    items,
    taskStatus,
    active,
    busy,
    error,
    toggle,
    open,
    canEnable: !!key,
    refresh: () => refresh.current(),
  };
}
