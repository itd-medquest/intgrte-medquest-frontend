import { ArrowUpRight, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/cn';

export function StatCard({
  title,
  icon: Icon,
  tone = 'default',
  onOpen,
  children,
  className,
}: {
  title: string;
  icon: LucideIcon;
  tone?: 'brand' | 'default' | 'highlight';
  onOpen: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Card
      tone={tone}
      className={cn(
        'relative min-w-0 gap-4 p-5 mobile:p-4 motion-safe:transition-shadow hover:shadow-lg focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2',
        className,
      )}
    >
      <div className="flex items-center gap-3">
        <span
          className={cn(
            'grid size-9 shrink-0 place-items-center rounded-full',
            tone === 'brand'
              ? 'bg-highlight text-highlight-foreground'
              : 'bg-primary text-primary-foreground',
          )}
        >
          <Icon size={18} aria-hidden />
        </span>
        <button
          type="button"
          onClick={onOpen}
          className="flex flex-1 cursor-pointer items-center justify-between gap-2 text-left text-inherit text-sm font-semibold after:absolute after:inset-0 focus-visible:outline-none"
        >
          {title}
          <ArrowUpRight
            aria-hidden
            className="size-4 shrink-0 motion-safe:transition-transform group-hover/card:translate-x-0.5 group-hover/card:-translate-y-0.5"
          />
        </button>
      </div>
      {children}
    </Card>
  );
}
