import { useEffect, useRef, useState } from 'react';
import { formatCompactNumber } from '../utils/formatters';

export type MetricNumberFormat = 'compact' | 'percent' | 'integer';

interface AnimatedMetricNumberProps {
  value: number;
  format?: MetricNumberFormat;
  prefix?: string;
  suffix?: string;
  durationMs?: number;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function formatAnimatedValue(
  current: number,
  target: number,
  isDone: boolean,
  format: MetricNumberFormat
): string {
  const effective = isDone ? target : current;
  if (format === 'compact') {
    return formatCompactNumber(Math.round(effective));
  }
  if (format === 'integer') {
    return Math.round(effective).toLocaleString('en-US');
  }
  // percent
  if (isDone) {
    return `${target}%`;
  }
  if (target === 0 && effective === 0) {
    return '0%';
  }
  const hasDecimals = Math.abs(target % 1) > 0.0001;
  return hasDecimals ? `${effective.toFixed(2)}%` : `${Math.round(effective)}%`;
}

export function AnimatedMetricNumber({
  value,
  format = 'integer',
  prefix = '',
  suffix = '',
  durationMs = 680,
}: AnimatedMetricNumberProps) {
  const safeTarget = Number.isFinite(value) ? value : 0;
  const [displayValue, setDisplayValue] = useState<number>(() =>
    prefersReducedMotion() ? safeTarget : 0
  );
  const [isDone, setIsDone] = useState<boolean>(() => prefersReducedMotion());
  const latestDisplayRef = useRef<number>(prefersReducedMotion() ? safeTarget : 0);

  useEffect(() => {
    if (prefersReducedMotion()) {
      latestDisplayRef.current = safeTarget;
      setDisplayValue(safeTarget);
      setIsDone(true);
      return;
    }

    const fromValue = latestDisplayRef.current;
    if (fromValue === safeTarget) {
      setIsDone(true);
      return;
    }

    let rafId = 0;
    let startTime: number | null = null;
    setIsDone(false);

    const tick = (now: number) => {
      if (startTime === null) {
        startTime = now;
      }
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      const eased = easeOutCubic(progress);
      const next = fromValue + (safeTarget - fromValue) * eased;

      latestDisplayRef.current = next;
      setDisplayValue(next);

      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        latestDisplayRef.current = safeTarget;
        setDisplayValue(safeTarget);
        setIsDone(true);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [safeTarget, durationMs]);

  return (
    <>
      {prefix}
      {formatAnimatedValue(displayValue, safeTarget, isDone, format)}
      {suffix}
    </>
  );
}
