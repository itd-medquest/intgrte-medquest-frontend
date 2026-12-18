'use client';
import { useLayoutEffect, useRef, useState } from 'react';
import { paidDateLabel } from '../lib/voucher-format';
import type { Voucher } from '../types';
import styles from './voucher-document.module.css';

/** One segment per empty row keeps the pen line aligned with the existing table grid. */
export function EndOfDataCell({
  index,
  count,
  stamp,
}: {
  index: number;
  count: number;
  stamp: NonNullable<Voucher['endOfData']>;
}) {
  const date = paidDateLabel(stamp.at);
  const cell = useRef<HTMLTableCellElement>(null);
  const [angle, setAngle] = useState(0);
  const caption = index === Math.floor(count / 2);
  useLayoutEffect(() => {
    const element = cell.current;
    if (!caption || !element) return;
    const measure = () => {
      // Match the diagonal's direction at the current screen or print width.
      setAngle(
        (-Math.atan2(count * element.clientHeight * 1.02, element.clientWidth) * 180) / Math.PI,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [caption, count]);
  return (
    <td
      ref={cell}
      colSpan={2}
      className={styles.endOfDataCell}
      style={count === 1 ? { height: 48 } : undefined}
      data-end-of-data-segment=""
    >
      <svg
        aria-hidden="true"
        className={styles.endOfDataLine}
        preserveAspectRatio="none"
        viewBox="0 0 100 100"
      >
        <line
          x1="67.164"
          y1="0"
          x2="67.164"
          y2="100"
          className={styles.endOfDataDivider}
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1={(100 * (count - index - 1)) / count}
          y1="101"
          x2={(100 * (count - index)) / count}
          y2="-1"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {caption && (
        <span
          className={styles.endOfDataText}
          style={{
            left: `${(100 * (count - index - 0.5)) / count}%`,
            transform: `translate(-50%, -50%) rotate(${angle}deg)`,
          }}
          role="note"
          aria-label={`End of Data · ${stamp.employeeCode} · ${date}`}
        >
          <strong>End of Data</strong>
          <span>
            {stamp.employeeCode} · {date}
          </span>
        </span>
      )}
    </td>
  );
}
