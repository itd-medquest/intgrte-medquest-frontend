'use client';
import { profileChanged } from '@/features/auth/services/profile.service';
import { isPVView, pvAccessChanged } from '@/features/payment-voucher/lib/assignments';
import { WorkspaceSidebar } from './workspace-sidebar';
import { AccountMenu } from './account-menu';
import { ThemeToggle } from './theme-toggle';
import { DashboardGreeting } from '@/features/easyrecap/dashboard/components/dashboard-greeting';
import { useWorkspaceSidebar } from '@/hooks/use-workspace-sidebar';
import { useConditionalPolling } from '@/hooks/use-conditional-polling';
import { BrandLogo } from '@/components/common/brand-logo';
import { Loading } from '@/components/ui';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Toast } from '@/components/ui/toast';
import { useSession } from '@/features/auth/hooks/use-session';
import { getCurrentActor, signOut } from '@/features/auth/services/auth.service';
import { LOGIN_PATH, loginPath } from '@/features/auth/utils/login-navigation';
import { useDashboard } from '@/features/easyrecap/dashboard/hooks/use-dashboard';
import { useJakartaClock } from '@/features/easyrecap/dashboard/hooks/use-jakarta-clock';
import { greetingAt } from '@/features/easyrecap/dashboard/utils/greeting';
import { NotificationProvider } from '@/features/notifications/components/notification-provider';
import { NotificationMenu } from '@/features/notifications/components/notification-menu';
import { InvoiceDetail } from '@/features/easyrecap/invoices/components/invoice-detail';
import {
  getInvoice,
  resolveMapping,
  syncInvoice,
} from '@/features/easyrecap/invoices/services/invoices.service';
import { type Detail, type Invoice } from '@/features/easyrecap/invoices/types';
import { listBranches } from '@/features/settings/services/settings.service';
import { cn } from '@/lib/cn';
import { type Branch } from '@/types';
import type { View } from '@/types/navigation';
import {
  PanelLeftClose,
  PanelLeftOpen,
  CircleAlert,
  LayoutDashboard,
  Menu,
  FileText,
  Receipt,
  UploadCloud,
  Users,
  ShieldCheck,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { WorkspaceContext } from './workspace-context';
import {
  accessibleHome,
  canAccessView,
  workspaceLocation,
  workspacePath,
} from '@/lib/workspace-navigation';
import { EasyRecapDashboardFilters } from '@/features/easyrecap/components/dashboard-page';
const views: Record<
  View,
  {
    label: string;
    title: string;
    description: string;
  }
> = {
  pvHome: {
    label: 'Payment Voucher',
    title: 'Payment Voucher',
    description: 'Pengajuan dan approval pembayaran.',
  },
  pvRequests: {
    label: 'Payment Voucher / Pengajuan PV',
    title: 'Pengajuan PV',
    description: 'Pengajuan pembayaran invoice vendor.',
  },
  pvLists: {
    label: 'Payment Voucher / PV List',
    title: 'PV List',
    description: 'Daftar pembayaran per PT.',
  },
  pvPayments: {
    label: 'Payment Voucher / Proses Pembayaran',
    title: 'Proses Pembayaran',
    description: 'Pantau pembayaran sampai selesai.',
  },
  pvApprovals: {
    label: 'Payment Voucher / Approval',
    title: 'Approval',
    description: 'Tugas persetujuan Anda.',
  },
  imports: {
    label: 'Faktur Penjualan (Invoices)',
    title: 'Faktur Penjualan.',
    description: 'Pantau riwayat invoice dan kelola pengiriman Faktur Penjualan ke Accurate.',
  },
  dashboard: {
    label: 'Dashboard',
    title: 'Dashboard',
    description: 'Ringkasan integrasi Zenoti & Accurate dalam satu ruang kerja.',
  },
  receipts: {
    label: 'Penerimaan Penjualan (Receipt)',
    title: 'Penerimaan Penjualan.',
    description: 'Faktur yang telah tersimpan di Accurate sebagai dasar pencatatan penerimaan.',
  },
  users: {
    label: 'User Management',
    title: 'Tim yang terhubung.',
    description: 'Kelola anggota ruang kerja dan hak akses sesuai tanggung jawabnya.',
  },
  settings: {
    label: 'Settings',
    title: 'Atur alur integrasi Anda.',
    description: 'Kelola koneksi, mapping cabang, dan keamanan akun.',
  },
  audit: {
    label: 'Audit Log',
    title: 'Setiap tindakan, tercatat.',
    description: 'Telusuri aktivitas operasional dan perubahan konfigurasi.',
  },
  account: {
    label: 'Akun Saya',
    title: 'Profil dan keamanan akun Anda.',
    description: 'Kelola identitas profil dan password untuk akses ruang kerja.',
  },
  notifications: {
    label: 'Notifikasi',
    title: 'Notifikasi Anda.',
    description: 'Pantau status invoice dan hal yang membutuhkan perhatian.',
  },
};
export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const location = workspaceLocation(pathname);
  const activeModule = location?.module ?? 'recap';
  const view = location?.view ?? 'dashboard';
  const { actor, setActor, checking } = useSession();
  const leavingSession = useRef(false);
  useEffect(() => {
    if (!actor?.id) return;
    let active = true;
    let pending = false;
    const refresh = () => {
      if (!active || pending || document.hidden) return;
      pending = true;
      void getCurrentActor()
        .then((value) => {
          if (active)
            setActor((previous) =>
              JSON.stringify(previous) === JSON.stringify(value) ? previous : value,
            );
        })
        .catch(() => {})
        .finally(() => {
          pending = false;
        });
    };
    const interval = window.setInterval(refresh, 15_000);
    window.addEventListener(pvAccessChanged, refresh);
    window.addEventListener(profileChanged, refresh);
    window.addEventListener('storage', refresh);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      active = false;
      window.clearInterval(interval);
      window.removeEventListener(pvAccessChanged, refresh);
      window.removeEventListener(profileChanged, refresh);
      window.removeEventListener('storage', refresh);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [actor?.id, setActor]);
  const [mobile, setMobile] = useState(false);
  const { collapsed, toggle: toggleSidebar, mainRef } = useWorkspaceSidebar();
  const closeMobile = useCallback(() => setMobile(false), []);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branch, setBranch] = useState('');
  const [days, setDays] = useState('30');
  const [detail, setDetail] = useState<Detail | null>(null);
  const [busy, setBusy] = useState(false);
  const now = useJakartaClock();
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{
    text: string;
    error: boolean;
  } | null>(null);
  const contentRef = useRef<HTMLElement>(null);
  const { dashboard, setDashboard, loaded, load } = useDashboard({
    actor,
    view,
    branch,
    days,
    setError,
    enabled:
      activeModule === 'recap' &&
      !detail &&
      !!actor &&
      canAccessView(actor, 'dashboard', activeModule),
  });
  const admin = actor?.role === 'super_admin';
  const canAccess = (next: View) => !!actor && canAccessView(actor, next, activeModule);
  const operate = canAccess('imports') || canAccess('receipts');
  const allowed = !!location && !!actor && canAccessView(actor, view, activeModule);
  useEffect(() => {
    if (!checking && !actor && !leavingSession.current)
      router.replace(
        loginPath(window.location.pathname + window.location.search + window.location.hash),
      );
  }, [actor, checking, pathname, router]);
  useEffect(() => {
    setMobile(false);
    setDetail(null);
    setError('');
    if (contentRef.current) contentRef.current.scrollTop = 0;
  }, [pathname]);
  useEffect(() => {
    const expire = () => {
      if (leavingSession.current) return;
      leavingSession.current = true;
      setActor(null);
      setDetail(null);
      setDashboard(null);
      router.replace(
        loginPath(
          window.location.pathname + window.location.search + window.location.hash,
          'session-expired',
        ),
      );
    };
    window.addEventListener('imp:session-expired', expire);
    return () => window.removeEventListener('imp:session-expired', expire);
  }, [router, setActor, setDashboard]);
  useEffect(() => {
    if (
      !actor ||
      !(
        ['dashboard', 'imports', 'receipts', 'settings'].some((view) =>
          canAccessView(actor, view as View, 'recap'),
        ) || canAccessView(actor, 'settings', 'command')
      )
    )
      return;
    listBranches()
      .then(setBranches)
      .catch((e) => setError(e.message));
  }, [actor]);
  const closeDetail = useCallback(() => setDetail(null), []);
  const refreshDetail = useCallback(
    async (signal: AbortSignal) => {
      if (!detail?.id) return;
      try {
        const next = await getInvoice(detail.id, signal);
        if (!signal.aborted) setDetail(next);
      } catch (cause) {
        if (!signal.aborted)
          setError(cause instanceof Error ? cause.message : 'Detail invoice gagal dimuat.');
        throw cause;
      }
    },
    [detail?.id],
  );
  useConditionalPolling(!busy && detail?.syncStatus === 'PROCESSING', refreshDetail);
  async function run(task: () => Promise<unknown>, message: string, refreshDashboard = true) {
    setBusy(true);
    try {
      await task();
      setToast({ text: message, error: false });
      if (refreshDashboard && canAccess('dashboard') && activeModule === 'recap') await load();
    } catch (e) {
      setToast({ text: e instanceof Error ? e.message : 'Tindakan gagal.', error: true });
    } finally {
      setBusy(false);
    }
  }
  function navigate(next: View) {
    if (!canAccess(next)) return;
    router.push(workspacePath(activeModule, next));
    setMobile(false);
    if (contentRef.current) contentRef.current.scrollTop = 0;
  }
  async function logout() {
    setBusy(true);
    try {
      const result = await signOut();
      if (result.error) throw new Error('Gagal keluar.');
      leavingSession.current = true;
      setActor(null);
      setDashboard(null);
      setDetail(null);
      router.replace(LOGIN_PATH);
      setMobile(false);
      setError('');
      setToast({ text: 'Anda telah keluar.', error: false });
    } catch (error) {
      setToast({ text: error instanceof Error ? error.message : 'Gagal keluar.', error: true });
    } finally {
      setBusy(false);
    }
  }
  async function openInvoice(i: Pick<Invoice, 'id'>) {
    if (!actor || !canAccessView(actor, 'imports', 'recap')) return;
    await run(async () => setDetail(await getInvoice(i.id)), 'Detail invoice dimuat.', false);
  }
  async function sync(id: string) {
    await run(async () => {
      await syncInvoice(id);
      if (detail?.id === id) setDetail(await getInvoice(id));
    }, 'Invoice masuk antrean. Status akan diperbarui otomatis.');
  }
  if (checking || !actor)
    return (
      <div className="boot min-h-screen flex flex-col items-center justify-center">
        <BrandLogo />
        <Loading />
      </div>
    );
  if (!allowed) {
    const home = accessibleHome(actor);
    return (
      <div className="boot min-h-screen flex flex-col items-center justify-center gap-5 px-6 text-center">
        <BrandLogo />
        <ShieldCheck className="size-10 text-muted-foreground" />
        <h1 className="text-2xl font-semibold">
          {home ? 'Akses tidak diizinkan' : 'Akses belum diberikan'}
        </h1>
        <p className="max-w-md text-sm text-muted-foreground">
          {home
            ? 'Anda tidak memiliki akses ke ruang kerja atau menu ini. Hubungi Super Admin jika Anda memerlukan akses.'
            : 'Super Admin belum memberikan akses ruang kerja untuk akun Anda. Silakan hubungi Super Admin.'}
        </p>
        {home && (
          <Button onClick={() => router.replace(home)}>
            Kembali ke halaman yang dapat diakses
          </Button>
        )}
        <Button variant="outline" disabled={busy} onClick={() => void logout()}>
          Keluar akun
        </Button>
      </div>
    );
  }
  const nav: {
    id: View;
    icon: typeof LayoutDashboard;
  }[] =
    activeModule === 'command'
      ? [{ id: 'dashboard', icon: LayoutDashboard }]
      : [
          { id: 'dashboard', icon: LayoutDashboard },
          ...(canAccess('imports') ? [{ id: 'imports' as const, icon: UploadCloud }] : []),
          ...(canAccess('receipts') ? [{ id: 'receipts' as const, icon: Receipt }] : []),
          ...(admin ? [{ id: 'users' as const, icon: Users }] : []),
        ];
  return (
    <WorkspaceContext.Provider
      value={{
        actor,
        admin,
        operate,
        canAccess,
        branches,
        branch,
        setBranch,
        days,
        setDays,
        dashboard,
        loaded,
        error,
        run,
        openInvoice,
        navigate,
        reloadBranches: () =>
          listBranches()
            .then(setBranches)
            .catch((e) => setError(e.message)),
      }}
    >
      <NotificationProvider
        key={actor.id + String(canAccessView(actor, 'pvApprovals', 'recap'))}
        actorId={actor.id}
        approvals={canAccessView(actor,'pvApprovals','recap')}
      >
      <div
        data-sidebar-collapsed={collapsed}
        className="app-shell flex overflow-hidden [--sidebar-width:280px] data-[sidebar-collapsed=true]:[--sidebar-width:80px] mobile:[--sidebar-width:0px] mobile:data-[sidebar-collapsed=true]:[--sidebar-width:0px]"
      >
        {mobile && (
          <div
            className="sidebar-overlay hidden mobile:block mobile:fixed mobile:inset-0 mobile:z-25 mobile:bg-[#302a4355] mobile:[backdrop-filter:blur(2px)]"
            onClick={() => setMobile(false)}
          />
        )}
        <WorkspaceSidebar
          actor={actor}
          collapsed={collapsed}
          mobile={mobile}
          activeModule={activeModule}
          view={view}
          items={nav
            .filter((item) => canAccess(item.id))
            .map((item) => ({ ...item, label: views[item.id].label }))}
          onCloseMobile={closeMobile}
          onModuleChange={(module) => {
            const home = accessibleHome(actor, module);
            if (home) router.push(home);
            setMobile(false);
            setDetail(null);
            setError('');
          }}
        />
        <div
          ref={mainRef}
          className="main-shell ml-[var(--sidebar-width)] flex h-full min-h-0 w-[calc(100%_-_var(--sidebar-width))] min-w-0 flex-col mobile:ml-0 mobile:w-full"
        >
          <header className="topbar h-18.25 shrink-0 py-0 px-8.75 border-b border-solid border-b-line bg-control flex items-center justify-between gap-5 wide:py-0 wide:px-11.25 compact:py-0 compact:px-6 mobile:h-15.25 mobile:py-0 mobile:px-4.5">
            <div className="breadcrumb flex min-w-0 flex-1 items-center gap-3 text-[11px] whitespace-nowrap mobile:text-[10px] mobile:gap-2.25">
              <Button
                className="icon-button items-center justify-center mobile:min-w-8.5 mobile-menu hidden mobile:inline-flex mobile:-ml-1.25 mobile:-mr-0.75"
                aria-label="Buka navigasi"
                aria-controls="workspace-sidebar"
                aria-expanded={mobile}
                onClick={() => setMobile(true)}
                variant="ghost"
                size="icon"
              >
                <Menu size={21} data-icon="inline-start" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="mobile:hidden"
                aria-label={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
                aria-expanded={!collapsed}
                aria-controls="workspace-sidebar"
                onClick={toggleSidebar}
              >
                {collapsed ? (
                  <PanelLeftOpen data-icon="inline-start" />
                ) : (
                  <PanelLeftClose data-icon="inline-start" />
                )}
              </Button>
              <span>{activeModule === 'command' ? 'Command' : 'Easy Recap'}</span>
              <span className="breadcrumb-slash text-muted-foreground mobile:hidden">/</span>
              <strong className="min-w-0 truncate">{views[view].label}</strong>
            </div>
            <div className="topbar-right flex items-center gap-4.5 compact:gap-3 mobile:gap-2.25">
              <span className="topbar-date text-[10px] text-muted-foreground tablet:hidden">
                {new Intl.DateTimeFormat('id-ID', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                  timeZone: 'Asia/Jakarta',
                }).format(now ?? new Date())}
              </span>
              <ThemeToggle />
              {(canAccessView(actor, 'imports', 'recap') ||
                canAccessView(actor, 'pvApprovals', 'recap')) && (
                <NotificationMenu
                  invoices={canAccessView(actor, 'imports', 'recap')}
                  actorId={actor.id}
                  onAll={() => navigate('notifications')}
                  onInvoice={openInvoice}
                />
              )}
              <AccountMenu
                actor={actor}
                busy={busy}
                onAccount={() => navigate('account')}
                onSignOut={() => void logout()}
              />
            </div>
          </header>
          <main
            ref={contentRef}
            className="workspace-content"
            tabIndex={0}
            aria-label="Konten ruang kerja"
          >
            {view !== 'imports' && !isPVView(view) && view !== 'pvHome' && (
              <div
                className={cn(
                  'page-heading flex justify-between gap-5 items-center mb-5.75 wide:mb-7 compact:items-start compact:gap-2.5 tablet:flex-wrap',
                  view === 'dashboard' && 'dashboard-heading',
                )}
              >
                <div>
                  <h1>
                    {activeModule === 'command' && view === 'dashboard'
                      ? 'Dashboard eksekutif'
                      : view === 'dashboard'
                        ? `${now ? greetingAt(now) : 'Selamat datang'} - ${actor.name} 👋`
                        : views[view].title}
                  </h1>
                  <p>
                    {activeModule === 'command' && view === 'dashboard' ? (
                      'Ruang untuk insight dan ringkasan kinerja bisnis Anda.'
                    ) : view === 'dashboard' ? (
                      <DashboardGreeting />
                    ) : (
                      views[view].description
                    )}
                  </p>
                </div>
                {view === 'dashboard' && operate && activeModule === 'recap' && (
                  <div className="heading-actions flex flex-wrap justify-center gap-3 pt-5 mobile:w-full mobile:gap-2">
                    {canAccess('imports') && (
                      <Button
                        className="button inline-flex items-center justify-center whitespace-nowrap secondary"
                        disabled={busy}
                        onClick={() => navigate('imports')}
                        variant="outline"
                      >
                        <FileText data-icon="inline-start" />
                        <span>Faktur Penjualan</span>
                      </Button>
                    )}
                    {canAccess('receipts') && (
                      <Button
                        className="button inline-flex items-center justify-center whitespace-nowrap primary"
                        disabled={busy}
                        onClick={() => navigate('receipts')}
                        variant="default"
                      >
                        <Receipt data-icon="inline-start" /> Penerimaan Penjualan
                      </Button>
                    )}
                  </div>
                )}
              </div>
            )}
            {view === 'dashboard' && activeModule === 'recap' && <EasyRecapDashboardFilters />}
            {error && (
              <Alert
                className="alert flex gap-2.5 items-start py-3.5 px-4 mb-5 warning"
                role="alert"
                variant="destructive"
              >
                <AlertDescription>
                  <CircleAlert size={19} />
                  <p>{error}</p>
                  <Button
                    className="inline-flex items-center whitespace-nowrap"
                    onClick={load}
                    variant="ghost"
                  >
                    Coba lagi
                  </Button>
                </AlertDescription>
              </Alert>
            )}
            {children}
            <footer className="page-footer pt-6 pr-0 pb-5.5 pl-0 border-t border-solid border-t-border flex items-center justify-between gap-3.75 mt-7 text-[8px] text-muted-foreground mobile:mt-6 mobile:text-[7px] mobile:gap-2">
              <div className="flex items-center gap-3">
                <BrandLogo className="w-16" />
              </div>
              <span>
                <ShieldCheck size={13} /> Secured Platform
              </span>
            </footer>
          </main>
        </div>
        {detail && (
          <InvoiceDetail
            invoice={detail}
            close={closeDetail}
            operate={canAccessView(actor, 'imports', 'recap')}
            admin={canAccessView(actor, 'imports', 'recap')}
            busy={busy}
            sync={sync}
            fix={(id) =>
              run(async () => {
                await resolveMapping(id);
                setDetail(await getInvoice(id));
              }, 'Mapping simulasi diperbaiki. Invoice siap di-retry.')
            }
          />
        )}
        {toast && (
          <Toast
            message={toast.text}
            error={toast.error}
            duration={6500}
            onClose={() => setToast(null)}
          />
        )}
      </div>
      </NotificationProvider>
    </WorkspaceContext.Provider>
  );
}
