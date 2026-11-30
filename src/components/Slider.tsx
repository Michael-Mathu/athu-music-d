import { useCallback, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

interface SliderProps {
  value: number;
  max: number;
  min?: number;
  step?: number;
  /** Called continuously while dragging. */
  onChange?: (value: number) => void;
  /** Called once when the user releases. */
  onCommit?: (value: number) => void;
  /** Reports drag value so the parent can show a scrub preview. */
  onScrub?: (value: number | null) => void;
  ariaLabel: string;
  ariaValueText?: string;
  className?: string;
  disabled?: boolean;
}

export function Slider({
  value,
  max,
  min = 0,
  step,
  onChange,
  onCommit,
  onScrub,
  ariaLabel,
  ariaValueText,
  className,
  disabled,
}: SliderProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<number | null>(null);
  const range = max - min || 1;
  const shown = drag ?? value;
  const pct = Math.max(0, Math.min(100, ((shown - min) / range) * 100));

  const fromEvent = useCallback(
    (clientX: number) => {
      const rect = ref.current?.getBoundingClientRect();
      if (!rect || rect.width === 0) return min;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      let v = min + ratio * range;
      if (step) v = Math.round(v / step) * step;
      return Math.max(min, Math.min(max, v));
    },
    [min, max, range, step],
  );

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const v = fromEvent(e.clientX);
    setDrag(v);
    onScrub?.(v);
    onChange?.(v);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (drag === null) return;
    const v = fromEvent(e.clientX);
    setDrag(v);
    onScrub?.(v);
    onChange?.(v);
  };
  const finish = (e: PointerEvent<HTMLDivElement>) => {
    if (drag === null) return;
    const v = fromEvent(e.clientX);
    setDrag(null);
    onScrub?.(null);
    onCommit?.(v);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) return;
    const big = range / 10;
    const small = step ?? range / 50;
    let next: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = value + (e.shiftKey ? big : small);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = value - (e.shiftKey ? big : small);
    else if (e.key === 'Home') next = min;
    else if (e.key === 'End') next = max;
    else if (e.key === 'PageUp') next = value + big;
    else if (e.key === 'PageDown') next = value - big;
    if (next === null) return;
    e.preventDefault();
    e.stopPropagation();
    next = Math.max(min, Math.min(max, next));
    onChange?.(next);
    onCommit?.(next);
  };

  return (
    <div
      ref={ref}
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label={ariaLabel}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={Math.round(shown)}
      aria-valuetext={ariaValueText}
      aria-disabled={disabled || undefined}
      className={`slider ${drag !== null ? 'is-dragging' : ''} ${className ?? ''}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finish}
      onPointerCancel={finish}
      onKeyDown={onKeyDown}
      style={disabled ? { opacity: 0.4 } : undefined}
    >
      <div className="slider-track">
        <div className="slider-fill" style={{ width: `${pct}%` }} />
      </div>
      <div className="slider-thumb" style={{ left: `${pct}%` }} />
    </div>
  );
}
