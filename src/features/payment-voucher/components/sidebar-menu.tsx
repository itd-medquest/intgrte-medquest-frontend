'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ChevronDown, TicketCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/cn';
import type { Actor } from '@/types';
import type { View } from '@/types/navigation';
import { hasPVAccess, isPVView } from '../lib/assignments';
import { pvMenuLabels, pvViews } from '../types';
const paths = {
  pvRequests: 'pengajuan',
  pvLists: 'pv-list',
  pvPayments: 'proses-pembayaran',
  pvApprovals: 'approval',
};
export function PaymentVoucherSidebar({
  actor,
  view,
  collapsed,
  onNavigate,
}: {
  actor: Actor;
  view: View;
  collapsed: boolean;
  onNavigate: () => void;
}) {
  const active = isPVView(view) || view === 'pvHome';
  const [open, setOpen] = useState(active);
  useEffect(() => {
    if (active) setOpen(true);
  }, [active]);
  const available = pvViews.filter((item) => hasPVAccess(actor, item));
  if (!available.length) return null;
  return (
    <>
      <Collapsible
        open={open}
        onOpenChange={setOpen}
        className={cn(collapsed && 'min-[761px]:hidden')}
      >
        <CollapsibleTrigger asChild>
          <Button
            variant="ghost"
            className={cn(
              'nav-item h-12 w-full justify-start gap-3 px-3',
              active && 'text-primary',
            )}
            aria-label="Payment Voucher"
          >
            <TicketCheck data-icon="inline-start" />
            <span className="flex-1 text-left">Payment Voucher</span>
            <ChevronDown
              className={cn(
                'transition-transform duration-200 motion-reduce:transition-none',
                open && 'rotate-180',
              )}
              data-icon="inline-end"
            />
          </Button>
        </CollapsibleTrigger>
        <CollapsibleContent className="pv-submenu overflow-hidden">
          <nav
            aria-label="Submenu Payment Voucher"
            className="ml-6 flex flex-col gap-1 border-l border-border py-1 pl-3"
          >
            {available.map((item) => {
              return (
                <Button
                  key={item}
                  variant="ghost"
                  className={cn(
                    'nav-item h-10 w-full justify-start gap-2 px-3',
                    view === item && 'active',
                  )}
                  asChild
                >
                  <Link
                    href={`/easyrecap/payment-voucher/${paths[item]}`}
                    prefetch={false}
                    aria-current={view === item ? 'page' : undefined}
                    onNavigate={onNavigate}
                  >
                    <span className="truncate">{pvMenuLabels[item]}</span>
                  </Link>
                </Button>
              );
            })}
          </nav>
        </CollapsibleContent>
      </Collapsible>
      {collapsed && (
        <div className="hidden min-[761px]:flex min-[761px]:justify-center">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Payment Voucher"
                title="Payment Voucher"
                className={cn('nav-item size-12', active && 'active')}
              >
                <TicketCheck />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="right" sideOffset={12}>
              <DropdownMenuLabel>Payment Voucher</DropdownMenuLabel>
              <DropdownMenuGroup>
                {available.map((item) => {
                  return (
                    <DropdownMenuItem key={item} asChild>
                      <Link
                        href={`/easyrecap/payment-voucher/${paths[item]}`}
                        prefetch={false}
                        onNavigate={onNavigate}
                      >
                        {pvMenuLabels[item]}
                      </Link>
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}
    </>
  );
}
