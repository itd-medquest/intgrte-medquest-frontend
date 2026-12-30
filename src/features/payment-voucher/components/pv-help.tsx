'use client';
import { CircleHelp } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { guides, type Step } from './pv-help-steps';

type Tour = { steps: { target: HTMLElement; step: Step }[]; index: number };

export function PVHelp({ guide, example }: { guide: keyof typeof guides; example?: string }) {
  const [tour, setTour] = useState<Tour>();
  const trigger = useRef<HTMLButtonElement>(null);
  function start() {
    const root = trigger.current?.closest('[role="dialog"],[role="alertdialog"],[data-pv-page]');
    if (!root) return;
    const steps = guides[guide].flatMap((step: Step) => {
      const target = Array.from(root.querySelectorAll<HTMLElement>(step[0])).find(
        (el) =>
          el.getClientRects().length &&
          el.offsetWidth > 2 &&
          el.offsetHeight > 2 &&
          getComputedStyle(el).visibility === 'visible',
      );
      return target ? [{ target, step }] : [];
    });
    if (!steps.length && trigger.current)
      steps.push({
        target: trigger.current,
        step: [
          '',
          'Panduan halaman',
          'Belum ada data yang bisa ditampilkan. Coba lagi setelah halaman selesai dimuat atau periksa akses Anda.',
        ],
      });
    setTour({ steps, index: 0 });
  }
  return (
    <>
      <Button
        ref={trigger}
        type="button"
        aria-haspopup="dialog"
        variant="ghost"
        size="icon"
        aria-label="Panduan halaman"
        title="Panduan halaman"
        className="shrink-0 text-muted-foreground hover:text-accent-foreground"
        onClick={start}
      >
        <CircleHelp className="size-5" />
      </Button>
      {tour && <Walkthrough tour={tour} example={example} change={setTour} />}
    </>
  );
}

const shade = 'rgb(0 0 0 / 65%)';

const center = (start: number, size: number, offset: number, viewport: number, extent: number) =>
  Math.max(
    0,
    Math.min(extent - viewport, offset + start + (Math.min(size, viewport) - viewport) / 2),
  );

function Walkthrough({
  tour,
  example,
  change,
}: {
  tour: Tour;
  example?: string;
  change: (value?: Tour) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const { steps, index } = tour;
  const { target, step } = steps[index];
  const sample = step[3] ?? (index === 0 ? example : undefined);
  const last = index === steps.length - 1;
  useLayoutEffect(() => {
    const overlay = dialog.current!;
    overlay.showModal();
    // Handle Escape before the underlying Radix dialog gets it.
    function escape(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation();
        event.preventDefault();
        change();
      }
    }
    window.addEventListener('keydown', escape, true);
    return () => {
      window.removeEventListener('keydown', escape, true);
      overlay.close();
    };
  }, [change]);
  useLayoutEffect(() => {
    const frame = ring.current!,
      card = panel.current!;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const containers: HTMLElement[] = [];
    for (let node = target.parentElement; node; node = node.parentElement) {
      const css = getComputedStyle(node);
      if (/auto|scroll/.test(css.overflowY + css.overflowX)) containers.push(node);
    }
    // Only scroll the target's own scroll areas, leaving the page behind a modal in place.
    const initial = target.getBoundingClientRect();
    let targetLeft = initial.left,
      targetTop = initial.top;
    // Account for inner table scrolling when centering the outer form.
    for (const container of containers) {
      const box = container.getBoundingClientRect();
      const left = center(
        targetLeft - box.left,
        initial.width,
        container.scrollLeft,
        container.clientWidth,
        container.scrollWidth,
      );
      const top = center(
        targetTop - box.top,
        initial.height,
        container.scrollTop,
        container.clientHeight,
        container.scrollHeight,
      );
      targetLeft += container.scrollLeft - left;
      targetTop += container.scrollTop - top;
      container.scrollTo({ left, top, behavior: reduced ? 'instant' : 'smooth' });
    }
    if (!containers.length && !target.closest('[role=dialog],[role=alertdialog]'))
      target.scrollIntoView({ block: 'center', behavior: reduced ? 'instant' : 'smooth' });
    let raf = 0;
    function position() {
      raf = 0;
      if (!target.isConnected || !target.getClientRects().length) {
        change();
        return;
      }
      const rect = target.getBoundingClientRect();
      const width = innerWidth,
        height = innerHeight;
      let top = Math.max(8, rect.top),
        bottom = Math.min(height - 8, rect.bottom),
        left = Math.max(8, rect.left),
        right = Math.min(width - 8, rect.right);
      for (const node of containers) {
        const box = node.getBoundingClientRect();
        top = Math.max(top, box.top);
        bottom = Math.min(bottom, box.bottom);
        left = Math.max(left, box.left);
        right = Math.min(right, box.right);
      }
      const h = card.offsetHeight,
        w = card.offsetWidth;
      const above = targetTop + Math.min(initial.height, height) / 2 > height / 2;
      const side = right + w + 28 < width || left > w + 28;
      const px = side
        ? right + w + 28 < width
          ? right + 16
          : left - w - 16
        : (left + right - w) / 2;
      const py = side ? (top + bottom - h) / 2 : above ? top - h - 16 : bottom + 16;
      const y = Math.max(10, Math.min(height - h - 10, py));
      if (!side) {
        if (above) top = Math.max(top, y + h + 14);
        else bottom = Math.min(bottom, y - 14);
      }
      card.style.transform =
        'translate(' + Math.max(10, Math.min(width - w - 10, px)) + 'px,' + y + 'px)';
      frame.style.transform = 'translate(' + (left - 4) + 'px,' + (top - 4) + 'px)';
      frame.style.width = Math.max(0, right - left + 8) + 'px';
      frame.style.height = Math.max(0, bottom - top + 8) + 'px';
      const visible = bottom > top && right > left;
      frame.style.visibility = visible ? 'visible' : 'hidden';
      if (dialog.current) dialog.current.style.backgroundColor = visible ? 'transparent' : shade;
    }
    function schedule() {
      if (!raf) raf = requestAnimationFrame(position);
    }
    const observer = new ResizeObserver(schedule);
    observer.observe(target);
    observer.observe(card);
    window.addEventListener('scroll', schedule, true);
    window.addEventListener('resize', schedule);
    card.scrollTop = 0;
    position();
    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', schedule, true);
      window.removeEventListener('resize', schedule);
    };
  }, [target, change]);
  return (
    <dialog
      ref={dialog}
      aria-label="Panduan Payment Voucher"
      onCancel={(event) => {
        event.preventDefault();
        change();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden border-0 bg-transparent p-0 text-foreground pointer-events-auto backdrop:bg-transparent overscroll-contain"
    >
      <div
        ref={ring}
        data-pv-spotlight=""
        aria-hidden="true"
        className="absolute top-0 left-0 rounded-xl border-2 border-white"
        style={{ boxShadow: '0 0 0 2px var(--brand-blue), 0 0 0 150vmax ' + shade }}
      />
      <div
        ref={panel}
        className="absolute left-0 top-0 w-[min(360px,calc(100vw-20px))] max-h-[48dvh] overflow-auto rounded-2xl border border-border bg-popover p-4 text-left text-popover-foreground shadow-xl"
      >
        <div aria-live="polite" aria-atomic="true">
          <div className="flex items-center gap-3 text-xs font-medium text-muted-foreground">
            Langkah {index + 1} dari {steps.length}
            <div className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
              <div
                className="h-full origin-left bg-primary motion-safe:transition-transform"
                style={{ transform: 'scaleX(' + (index + 1) / steps.length + ')' }}
              />
            </div>
          </div>
          <div className="mt-3 text-base font-semibold">{step[1]}</div>
          <div className="mt-1 text-sm leading-relaxed">{step[2]}</div>
          {sample && (
            <div className="mt-2 rounded-lg bg-muted px-3 py-2 text-xs font-medium">
              Contoh: {sample}
            </div>
          )}
        </div>
        <div className="mt-4 flex items-center gap-1">
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="mr-auto h-9"
            onClick={() => change()}
          >
            Lewati
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-9"
            disabled={!index}
            onClick={() => change({ steps, index: index - 1 })}
          >
            Kembali
          </Button>
          <Button
            type="button"
            size="sm"
            className="h-9"
            onClick={() => change(last ? undefined : { steps, index: index + 1 })}
          >
            {last ? 'Selesai' : 'Lanjut'}
          </Button>
        </div>
      </div>
    </dialog>
  );
}
