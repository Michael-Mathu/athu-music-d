import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Icon, type IconName } from './Icon';

export interface MenuItem {
  label?: string;
  icon?: IconName;
  onSelect?: () => void;
  danger?: boolean;
  disabled?: boolean;
  checked?: boolean;
  shortcut?: string;
  submenu?: MenuItem[];
  separator?: boolean;
  heading?: string;
}

type Anchor = { x: number; y: number } | HTMLElement | { clientX: number; clientY: number };

interface MenuState {
  items: MenuItem[];
  x: number;
  y: number;
  anchorEl: HTMLElement | null;
  key: number;
}

interface MenuApi {
  openMenu: (items: MenuItem[], at: Anchor) => void;
  closeMenu: () => void;
}

const MenuContext = createContext<MenuApi>({ openMenu: () => {}, closeMenu: () => {} });

export const useMenu = () => useContext(MenuContext);

export function MenuProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<MenuState | null>(null);
  const counter = useRef(0);

  const closeMenu = useCallback(() => {
    setState((prev) => {
      prev?.anchorEl?.setAttribute('aria-expanded', 'false');
      return null;
    });
  }, []);

  const openMenu = useCallback((items: MenuItem[], at: Anchor) => {
    let x = 0;
    let y = 0;
    let anchorEl: HTMLElement | null = null;
    if (at instanceof HTMLElement) {
      const r = at.getBoundingClientRect();
      x = r.left;
      y = r.bottom + 6;
      anchorEl = at;
      at.setAttribute('aria-expanded', 'true');
    } else if ('clientX' in at) {
      x = at.clientX;
      y = at.clientY;
    } else {
      x = at.x;
      y = at.y;
    }
    counter.current += 1;
    setState((prev) => {
      prev?.anchorEl?.setAttribute('aria-expanded', 'false');
      return { items, x, y, anchorEl, key: counter.current };
    });
  }, []);

  const api = useMemo(() => ({ openMenu, closeMenu }), [openMenu, closeMenu]);

  useEffect(() => {
    if (!state) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Element | null;
      if (t?.closest?.('.menu')) return;
      if (state.anchorEl && t && state.anchorEl.contains(t)) return;
      closeMenu();
    };
    const onWheel = (e: WheelEvent) => {
      if ((e.target as Element | null)?.closest?.('.menu')) return;
      closeMenu();
    };
    const onBlur = () => closeMenu();
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('blur', onBlur);
    window.addEventListener('resize', onBlur);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', onBlur);
    };
  }, [state, closeMenu]);

  return (
    <MenuContext.Provider value={api}>
      {children}
      {state &&
        createPortal(
          <MenuPanel
            key={state.key}
            items={state.items}
            x={state.x}
            y={state.y}
            onClose={closeMenu}
            onDismissLevel={closeMenu}
            restoreFocus={state.anchorEl}
          />,
          document.body,
        )}
    </MenuContext.Provider>
  );
}

function isInteractive(item: MenuItem) {
  return !item.separator && !item.heading && !item.disabled;
}

function MenuPanel({
  items,
  x,
  y,
  onClose,
  onDismissLevel,
  parentRect,
  restoreFocus,
}: {
  items: MenuItem[];
  x: number;
  y: number;
  onClose: () => void;
  onDismissLevel: () => void;
  parentRect?: DOMRect;
  restoreFocus?: HTMLElement | null;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x, top: y, origin: 'top left' });
  const [focus, setFocus] = useState(-1);
  const [sub, setSub] = useState<{ index: number; rect: DOMRect } | null>(null);
  const hoverTimer = useRef<number | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { width, height } = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    let left = x;
    let top = y;
    let originX = 'left';
    let originY = 'top';
    if (parentRect) {
      left = parentRect.right - 4;
      top = parentRect.top - 5;
      if (left + width > vw - 8) {
        left = parentRect.left - width + 4;
        originX = 'right';
      }
    } else if (left + width > vw - 8) {
      left = Math.max(8, left - width);
      originX = 'right';
    }
    if (top + height > vh - 8) {
      top = parentRect ? Math.max(8, vh - height - 8) : Math.max(8, y - height - (parentRect ? 0 : 4));
      originY = 'bottom';
    }
    setPos({ left: Math.max(8, left), top: Math.max(8, top), origin: `${originY} ${originX}` });
    el.focus({ preventScroll: true });
  }, [x, y, parentRect]);

  useEffect(
    () => () => {
      if (hoverTimer.current) window.clearTimeout(hoverTimer.current);
    },
    [],
  );

  const openSub = (index: number) => {
    const el = ref.current?.querySelector<HTMLButtonElement>(`[data-idx="${index}"]`);
    if (!el) return;
    setSub({ index, rect: el.getBoundingClientRect() });
  };

  const activate = (item: MenuItem, index: number) => {
    if (!isInteractive(item)) return;
    if (item.submenu) {
      openSub(index);
      return;
    }
    onClose();
    restoreFocus?.focus?.({ preventScroll: true });
    // Run after the menu closes so the action can open dialogs/menus itself.
    window.setTimeout(() => item.onSelect?.(), 0);
  };

  const move = (dir: 1 | -1) => {
    if (items.length === 0) return;
    let i = focus;
    for (let n = 0; n < items.length; n += 1) {
      i = (i + dir + items.length) % items.length;
      if (isInteractive(items[i])) break;
    }
    setFocus(i);
  };

  const onKeyDown = (e: ReactKeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      move(1);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      move(-1);
    } else if (e.key === 'ArrowRight') {
      if (focus >= 0 && items[focus]?.submenu) {
        e.preventDefault();
        openSub(focus);
      }
    } else if (e.key === 'ArrowLeft') {
      if (parentRect) {
        e.preventDefault();
        onDismissLevel();
      }
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (focus >= 0) activate(items[focus], focus);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      if (parentRect) onDismissLevel();
      else {
        onClose();
        restoreFocus?.focus?.({ preventScroll: true });
      }
    } else if (e.key === 'Tab') {
      e.preventDefault();
    }
  };

  return (
    <>
      <div
        ref={ref}
        className="menu"
        role="menu"
        tabIndex={-1}
        style={{ left: pos.left, top: pos.top, transformOrigin: pos.origin }}
        onKeyDown={onKeyDown}
        onContextMenu={(e) => e.preventDefault()}
      >
        {items.map((item, i) => {
          if (item.separator) return <div key={`s${i}`} className="menu-sep" role="separator" />;
          if (item.heading) return <div key={`h${i}`} className="menu-heading">{item.heading}</div>;
          const focused = focus === i || sub?.index === i;
          return (
            <button
              key={`${item.label}-${i}`}
              data-idx={i}
              type="button"
              role="menuitem"
              aria-haspopup={item.submenu ? 'menu' : undefined}
              disabled={item.disabled}
              className={`menu-item ${focused ? 'is-focused' : ''} ${item.danger ? 'danger' : ''}`}
              onMouseEnter={() => {
                setFocus(i);
                if (hoverTimer.current) window.clearTimeout(hoverTimer.current);
                if (item.submenu) hoverTimer.current = window.setTimeout(() => openSub(i), 120);
                else if (sub) hoverTimer.current = window.setTimeout(() => setSub(null), 200);
              }}
              onClick={() => activate(item, i)}
            >
              {item.checked !== undefined ? (
                <span className="menu-check">{item.checked && <Icon name="check" size={14} strokeWidth={2.2} />}</span>
              ) : item.icon ? (
                <Icon name={item.icon} size={16} />
              ) : null}
              <span className="menu-item-label">{item.label}</span>
              {item.shortcut && <span className="menu-shortcut">{item.shortcut}</span>}
              {item.submenu && <Icon name="chevronRight" size={13} strokeWidth={2} />}
            </button>
          );
        })}
      </div>
      {sub && items[sub.index]?.submenu && (
        <MenuPanel
          items={items[sub.index].submenu!}
          x={0}
          y={0}
          parentRect={sub.rect}
          onClose={onClose}
          onDismissLevel={() => {
            setSub(null);
            ref.current?.focus({ preventScroll: true });
          }}
          restoreFocus={restoreFocus}
        />
      )}
    </>
  );
}
