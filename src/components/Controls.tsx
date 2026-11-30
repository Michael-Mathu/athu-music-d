import { useRef, type KeyboardEvent, type ReactNode } from 'react';
import { Icon, type IconName } from './Icon';

/* Segmented control ------------------------------------------------------- */
interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
  icon?: IconName;
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  size,
  className,
}: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (v: T) => void;
  ariaLabel: string;
  size?: 'lg';
  className?: string;
}) {
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  const ref = useRef<HTMLDivElement>(null);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const next = (index + (e.key === 'ArrowRight' ? 1 : -1) + options.length) % options.length;
    onChange(options[next].value);
    (ref.current?.children[next + 1] as HTMLElement | undefined)?.focus();
  };

  return (
    <div
      ref={ref}
      className={`segmented ${size === 'lg' ? 'lg' : ''} ${className ?? ''}`}
      role="radiogroup"
      aria-label={ariaLabel}
      onKeyDown={onKeyDown}
    >
      <span
        className="seg-indicator"
        style={{ width: `calc((100% - 4px) / ${options.length})`, transform: `translateX(${index * 100}%)` }}
      />
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          tabIndex={o.value === value ? 0 : -1}
          className="seg-item"
          onClick={() => onChange(o.value)}
        >
          {o.icon && <Icon name={o.icon} size={15} />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

/* Switch ----------------------------------------------------------------- */
export function Switch({
  checked,
  onChange,
  ariaLabel,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  ariaLabel: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      className="switch"
      onClick={() => onChange(!checked)}
    />
  );
}

/* Icon button ------------------------------------------------------------- */
export function IconButton({
  icon,
  label,
  onClick,
  size = 'md',
  iconSize,
  active,
  toggled,
  disabled,
  className,
  tipPos,
  noTip,
  ...rest
}: {
  icon: IconName;
  label: string;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  iconSize?: number;
  active?: boolean;
  toggled?: boolean;
  disabled?: boolean;
  className?: string;
  tipPos?: 'top' | 'bottom';
  noTip?: boolean;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'onClick'>) {
  const px = iconSize ?? (size === 'sm' ? 17 : size === 'lg' ? 22 : size === 'xl' ? 26 : 19);
  return (
    <button
      type="button"
      aria-label={label}
      data-tip={noTip ? undefined : label}
      data-tip-pos={tipPos}
      className={[
        'icon-btn',
        size !== 'md' ? size : '',
        active ? 'is-active' : '',
        toggled ? 'is-toggled' : '',
        className ?? '',
      ].join(' ')}
      onClick={onClick}
      disabled={disabled}
      {...rest}
    >
      <Icon name={icon} size={px} />
    </button>
  );
}

/* Playing bars ------------------------------------------------------------ */
export function Eq({ playing, className }: { playing: boolean; className?: string }) {
  return (
    <span className={`eq ${playing ? '' : 'is-paused'} ${className ?? ''}`} aria-label={playing ? 'Playing' : 'Paused'}>
      <i />
      <i />
      <i />
    </span>
  );
}

/* Empty state ------------------------------------------------------------ */
export function EmptyState({
  icon,
  title,
  description,
  children,
}: {
  icon: IconName;
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon name={icon} size={34} strokeWidth={1.6} />
      </div>
      <div className="empty-title">{title}</div>
      {description && <p className="empty-desc">{description}</p>}
      {children && <div className="empty-actions">{children}</div>}
    </div>
  );
}
