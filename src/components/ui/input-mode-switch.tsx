'use client';

import { useEffect, useRef, useState } from 'react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { ChevronRight } from 'lucide-react';
import { InputGroupButton } from './input-group';
import { Button } from './button';
import { cn } from '@/lib/cn';

export function InputModeSwitch({
  current,
  alternative,
  triggerLabel,
  groupLabel,
  optionLabel,
  disabled,
  wide,
  onSwitch,
  children,
  ...attributes
}: {
  current: string;
  alternative: string;
  triggerLabel: string;
  groupLabel: string;
  optionLabel: string;
  disabled?: boolean;
  wide?: boolean;
  onSwitch: () => void;
  children: (trigger: React.ReactNode) => React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const option = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [open]);

  const formatTrigger = (
    <CollapsibleTrigger asChild>
      <InputGroupButton
        ref={trigger}
        size="sm"
        className="h-8 gap-1 px-2"
        aria-label={triggerLabel}
        disabled={disabled}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowRight' || disabled) return;
          event.preventDefault();
          setOpen(true);
          requestAnimationFrame(() => option.current?.focus());
        }}
      >
        <span aria-hidden="true">{current}</span>
        <ChevronRight
          aria-hidden="true"
          className={cn(
            'transition-transform duration-150 ease-out motion-reduce:transition-none',
            open && 'rotate-180',
          )}
        />
      </InputGroupButton>
    </CollapsibleTrigger>
  );

  function switchFormat() {
    onSwitch();
    setOpen(false);
    requestAnimationFrame(() => trigger.current?.focus());
  }

  return (
    <Collapsible
      ref={root}
      open={open && !disabled}
      onOpenChange={setOpen}
      disabled={disabled}
      className="relative isolate min-w-0 [contain:layout_style]"
      {...attributes}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          event.preventDefault();
          event.stopPropagation();
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <div
        className={cn(
          'discount-format-front relative z-10 min-w-0',
          open && !disabled && (wide ? 'mr-24' : 'mr-11'),
        )}
      >
        {children(formatTrigger)}
      </div>
      <CollapsibleContent
        forceMount
        role="group"
        aria-label={groupLabel}
        aria-hidden={!open || disabled}
        inert={!open || disabled}
        className="absolute inset-0"
      >
        <div
          className="discount-format-slide absolute inset-0 overflow-hidden rounded-full border border-control-border bg-control"
          data-state={open && !disabled ? 'open' : 'closed'}
        >
          <Button
            ref={option}
            type="button"
            variant="ghost"
            disabled={disabled}
            aria-label={optionLabel}
            className={cn(
              'absolute inset-y-0 right-0 h-full rounded-full p-0',
              wide ? 'w-24' : 'w-11',
            )}
            onClick={switchFormat}
          >
            {alternative}
          </Button>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
