'use client';

import { CalendarDays, MapPin } from 'lucide-react';
import { Loading } from '@/components/ui';
import { SelectField, SelectFieldOption } from '@/components/ui/select-field';
import { useWorkspace } from '@/components/common/workspace-context';
import { Overview } from '../dashboard/components/overview';
import { VoucherCards, WorkspaceTools } from '../dashboard/components/workspace-cards';

function EasyRecapDashboardFilters() {
  const { branch, setBranch, days, setDays, branches } = useWorkspace();
  return (
    <>
      <div className="dashboard-toolbar">
        <div className="filter-bar flex items-center gap-2.25 mb-5.5 mobile:gap-2 mobile:flex-wrap mobile:mb-4.5">
          <SelectField
            variant="pill"
            icon={<MapPin />}
            className="w-auto min-w-40 mobile:flex-1 mobile:basis-36"
            aria-label="Filter cabang"
            value={branch}
            onValueChange={setBranch}
          >
            <SelectFieldOption value="">Semua cabang</SelectFieldOption>
            {branches.map((branch) => (
              <SelectFieldOption key={branch.id} value={branch.id}>
                {branch.name}
              </SelectFieldOption>
            ))}
          </SelectField>
          <SelectField
            variant="pill"
            icon={<CalendarDays />}
            className="w-auto min-w-40 mobile:flex-1 mobile:basis-36"
            aria-label="Filter periode"
            value={days}
            onValueChange={setDays}
          >
            <SelectFieldOption value="7">7 hari terakhir</SelectFieldOption>
            <SelectFieldOption value="30">30 hari terakhir</SelectFieldOption>
            <SelectFieldOption value="90">90 hari terakhir</SelectFieldOption>
            <SelectFieldOption value="365">1 tahun terakhir</SelectFieldOption>
          </SelectField>
        </div>
      </div>
    </>
  );
}

export function EasyRecapDashboardPage() {
  const { actor, operate, dashboard, loaded, error, openInvoice, navigate, canAccess } =
    useWorkspace();
  return (
    <>
      {operate && <EasyRecapDashboardFilters />}
      <VoucherCards key={JSON.stringify([actor.id, actor.accessVersion, actor.access])} />
      {operate && (
        <section aria-label="Penjualan">
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-lg font-semibold">Ringkasan Faktur & Penerimaan Penjualan</h2>
            <span className="text-xs text-muted-foreground">Sesuai filter cabang dan periode</span>
          </div>
          {!loaded && !error && <Loading />}
          {loaded && dashboard && (
            <Overview
              data={dashboard}
              onInvoice={openInvoice}
              onNavigate={navigate}
              canUpload={canAccess('imports')}
              canReceive={canAccess('receipts')}
            />
          )}
        </section>
      )}
      <WorkspaceTools />
    </>
  );
}
