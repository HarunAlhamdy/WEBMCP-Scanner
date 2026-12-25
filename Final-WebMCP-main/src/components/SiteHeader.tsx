/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { clsx } from 'clsx';
import {
  BookOpen,
  ClipboardCheck,
  ClipboardList,
  Handshake,
  Lightbulb,
  ListTodo,
  Mail,
  Menu,
  Monitor,
  Search,
  Shield,
  Sparkles,
  Trophy,
  X,
  type LucideIcon,
} from 'lucide-react';

/** All SPA views routed by App.tsx (matches VIEW_PATHS). */
export type SiteView =
  | 'scan'
  | 'about'
  | 'contact'
  | 'privacy'
  | 'changelog'
  | 'sponsors'
  | 'leaderboard'
  | 'webmcp'
  | 'desktop';

type NavItem = {
  id: string;
  label: string;
  Icon: LucideIcon;
  href?: string;
  view?: SiteView;
};

const PRIMARY: NavItem[] = [
  { id: 'scan', label: 'Scan', Icon: Search, view: 'scan' },
  { id: 'leaderboard', label: 'Leaderboard', Icon: Trophy, view: 'leaderboard' },
  { id: 'desktop', label: 'Desktop', Icon: Monitor, view: 'desktop' },
  { id: 'webmcp', label: 'What is WebMCP?', Icon: Lightbulb, view: 'webmcp' },
  { id: 'agentic', label: 'Agentic', Icon: ClipboardCheck, href: '/agentic' },
];

const SECONDARY: NavItem[] = [
  { id: 'about', label: 'About', Icon: BookOpen, view: 'about' },
  { id: 'contact', label: 'Contact', Icon: Mail, view: 'contact' },
  { id: 'privacy', label: 'Privacy', Icon: Shield, view: 'privacy' },
  { id: 'changelog', label: 'Changelog', Icon: ListTodo, view: 'changelog' },
  { id: 'sponsors', label: 'Sponsors', Icon: Handshake, view: 'sponsors' },
];

const EXTERNAL: NavItem[] = [
  { id: 'aiskills', label: 'AiSkillsFinder', Icon: Sparkles, href: '/aiskillsfinder' },
  { id: 'vibe', label: 'Vibe Survey', Icon: ClipboardList, href: '/vibecodesurvey/' },
];

const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#957fef]';

function activateItem(item: NavItem, onNavigate: (view: SiteView) => void) {
  if (item.view) onNavigate(item.view);
}

function PrimaryItem({
  item,
  active,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  onNavigate: (view: SiteView) => void;
}) {
  const className = clsx(
    'flex items-center justify-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-all min-h-10 min-w-10 sm:min-h-0 sm:min-w-0 sm:text-sm lg:px-4',
    focusRing,
    active ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-700',
  );
  const icon = <item.Icon className="w-3.5 h-3.5 shrink-0" aria-hidden />;
  const label = <span className="hidden md:inline">{item.label}</span>;

  if (item.href) {
    return (
      <a href={item.href} className={className} aria-label={item.label}>
        {icon}
        {label}
      </a>
    );
  }

  return (
    <button
      type="button"
      className={className}
      aria-label={item.label}
      aria-current={active ? 'page' : undefined}
      onClick={() => activateItem(item, onNavigate)}
    >
      {icon}
      {label}
    </button>
  );
}

function SecondaryItem({
  item,
  active,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  onNavigate: (view: SiteView) => void;
}) {
  const className = clsx(
    'flex items-center justify-center gap-[7.5px] rounded-full px-[12.5px] py-[5px] text-[15px] font-medium leading-none transition-all min-h-11 sm:min-h-[35px] sm:px-[15px] sm:py-[6px] sm:text-[17.5px]',
    focusRing,
    active
      ? 'bg-[#957fef]/10 text-[#712f79]'
      : 'text-zinc-500 hover:text-zinc-800 hover:bg-zinc-100',
  );
  const icon = <item.Icon className="w-[17.5px] h-[17.5px] shrink-0 opacity-70" aria-hidden />;

  if (item.href) {
    return (
      <a href={item.href} className={className}>
        {icon}
        {item.label}
      </a>
    );
  }

  return (
    <button
      type="button"
      className={className}
      aria-current={active ? 'page' : undefined}
      onClick={() => activateItem(item, onNavigate)}
    >
      {icon}
      {item.label}
    </button>
  );
}

function DrawerLink({
  item,
  active,
  onChoose,
}: {
  item: NavItem;
  active: boolean;
  onChoose: (item: NavItem) => void;
}) {
  const className = clsx(
    'flex w-full items-center gap-3 px-4 min-h-12 text-left text-base font-medium',
    focusRing,
    active ? 'bg-[#957fef]/10 text-[#712f79]' : 'text-zinc-800 hover:bg-zinc-50',
  );
  const content = (
    <>
      <item.Icon className="w-5 h-5 shrink-0 opacity-70" aria-hidden />
      {item.label}
    </>
  );

  if (item.href) {
    return (
      <a href={item.href} className={className} onClick={() => onChoose(item)}>
        {content}
      </a>
    );
  }

  return (
    <button
      type="button"
      className={className}
      aria-current={active ? 'page' : undefined}
      onClick={() => onChoose(item)}
    >
      {content}
    </button>
  );
}

export function SiteHeader({
  view,
  onNavigate,
}: {
  view: SiteView;
  onNavigate: (view: SiteView) => void;
}) {
  const [open, setOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const drawerId = useId();

  useEffect(() => {
    if (!open) return;

    const body = document.body;
    const scrollY = window.scrollY;
    const previous = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow,
    };
    body.style.position = 'fixed';
    body.style.top = `-${scrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
    body.style.overflow = 'hidden';

    const overlay = overlayRef.current;
    const trigger = menuButtonRef.current;
    const focusable = () =>
      overlay
        ? [...overlay.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')]
        : [];

    closeButtonRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusable();
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    const media = window.matchMedia('(min-width: 768px)');
    const onMedia = () => {
      if (media.matches) setOpen(false);
    };

    document.addEventListener('keydown', onKeyDown);
    media.addEventListener('change', onMedia);

    return () => {
      body.style.position = previous.position;
      body.style.top = previous.top;
      body.style.left = previous.left;
      body.style.right = previous.right;
      body.style.width = previous.width;
      body.style.overflow = previous.overflow;
      window.scrollTo(0, scrollY);
      document.removeEventListener('keydown', onKeyDown);
      media.removeEventListener('change', onMedia);
      trigger?.focus();
    };
  }, [open]);

  const chooseItem = (item: NavItem) => {
    activateItem(item, onNavigate);
    setOpen(false);
  };

  return (
    <header className="sticky top-0 z-20 w-full bg-white border-b border-zinc-200 print:hidden">
      <div className="md:hidden flex items-center justify-between gap-3 px-3 h-14">
        <button
          type="button"
          onClick={() => onNavigate('scan')}
          className={clsx('min-w-0 rounded-md', focusRing)}
          aria-label="WebMCP home"
        >
          <img
            src={`${import.meta.env.BASE_URL}logo.png`}
            alt=""
            className="h-8 w-auto max-w-[9.5rem] object-contain object-left"
          />
        </button>
        <button
          ref={menuButtonRef}
          type="button"
          className={clsx(
            'inline-flex items-center justify-center h-11 w-11 rounded-md text-zinc-800 hover:bg-zinc-100',
            focusRing,
          )}
          aria-expanded={open}
          aria-controls={drawerId}
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {open &&
        createPortal(
        <div
          ref={overlayRef}
          className="md:hidden fixed inset-0 z-[80] h-[100dvh] w-full"
          style={{ height: '100dvh' }}
        >
          <button
            type="button"
            className="absolute inset-0 h-full w-full bg-zinc-900/40"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
          />
          <div
            id={drawerId}
            role="dialog"
            aria-modal="true"
            aria-label="Site menu"
            className="absolute inset-y-0 right-0 flex h-full max-h-dvh w-[min(100%,20rem)] flex-col bg-white shadow-xl"
          >
            <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-zinc-200 px-3">
              <button
                type="button"
                onClick={() => chooseItem({ id: 'scan', label: 'Scan', Icon: Search, view: 'scan' })}
                className={clsx('min-w-0 rounded-md', focusRing)}
                aria-label="WebMCP home"
              >
                <img
                  src={`${import.meta.env.BASE_URL}logo.png`}
                  alt=""
                  className="h-8 w-auto max-w-[9.5rem] object-contain object-left"
                />
              </button>
              <button
                ref={closeButtonRef}
                type="button"
                className={clsx(
                  'inline-flex items-center justify-center h-11 w-11 rounded-md text-zinc-800 hover:bg-zinc-100',
                  focusRing,
                )}
                aria-label="Close menu"
                onClick={() => setOpen(false)}
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            <nav aria-label="Primary navigation" className="py-2">
              {PRIMARY.map((item) => (
                <div key={item.id} className="contents">
                  <DrawerLink item={item} active={item.view === view} onChoose={chooseItem} />
                </div>
              ))}
            </nav>
            <div className="mx-4 border-t border-zinc-200" />
            <nav aria-label="Secondary navigation" className="py-2">
              {[...SECONDARY, ...EXTERNAL].map((item) => (
                <div key={item.id} className="contents">
                  <DrawerLink item={item} active={item.view === view} onChoose={chooseItem} />
                </div>
              ))}
            </nav>
            </div>
          </div>
        </div>,
          document.body,
        )}

      <div className="hidden md:block mx-auto max-w-7xl px-3 sm:px-6 pt-2 pb-0">
        <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2 min-[880px]:grid-cols-[minmax(0,1fr)_minmax(0,auto)_minmax(0,1fr)] min-[880px]:gap-0">
          <button
            type="button"
            onClick={() => onNavigate('scan')}
            className={clsx('min-w-0 justify-self-start rounded-md', focusRing)}
            aria-label="WebMCP home"
          >
            <img
              src={`${import.meta.env.BASE_URL}logo.png`}
              alt=""
              className="h-8 sm:h-10 w-auto max-w-[5.75rem] sm:max-w-[8rem] object-contain object-left"
            />
          </button>

          <nav className="min-w-0 flex justify-center col-start-2" aria-label="Primary navigation">
            <div className="max-w-full overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <div className="bg-zinc-100 p-1 rounded-full inline-flex items-center gap-0.5 min-w-max">
                {PRIMARY.map((item) => (
                  <div key={item.id} className="contents">
                    <PrimaryItem
                      item={item}
                      active={item.view === view}
                      onNavigate={onNavigate}
                    />
                  </div>
                ))}
              </div>
            </div>
          </nav>

          <span className="hidden min-[880px]:block" aria-hidden="true" />
        </div>

        <nav
          className="flex flex-wrap items-center justify-center gap-x-[7.5px] gap-y-2 py-2.5 sm:gap-2.5 sm:py-[12.5px] border-t border-zinc-100 mt-2"
          aria-label="Secondary navigation"
        >
          {SECONDARY.map((item) => (
            <div key={item.id} className="contents">
              <SecondaryItem
                item={item}
                active={item.view === view}
                onNavigate={onNavigate}
              />
            </div>
          ))}
          <span className="hidden sm:inline h-5 w-px bg-zinc-200 mx-0.5" aria-hidden="true" />
          {EXTERNAL.map((item) => (
            <div key={item.id} className="contents">
              <SecondaryItem item={item} active={false} onNavigate={onNavigate} />
            </div>
          ))}
        </nav>
      </div>
    </header>
  );
}
