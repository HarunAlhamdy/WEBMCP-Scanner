/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { clsx } from 'clsx';
import {
  BookOpen,
  ClipboardCheck,
  ClipboardList,
  Lightbulb,
  ListTodo,
  Mail,
  Monitor,
  Search,
  Shield,
  Sparkles,
  Trophy,
  type LucideIcon,
} from 'lucide-react';

/** All SPA views routed by App.tsx (matches VIEW_PATHS). */
export type SiteView =
  | 'scan'
  | 'about'
  | 'contact'
  | 'privacy'
  | 'changelog'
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
];

const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#957fef]';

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
      onClick={() => item.view && onNavigate(item.view)}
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
      onClick={() => item.view && onNavigate(item.view)}
    >
      {icon}
      {item.label}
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
  return (
    <header className="sticky top-0 z-20 w-full bg-white border-b border-zinc-200 print:hidden">
      <div className="mx-auto max-w-7xl px-3 sm:px-6 pt-2 pb-0">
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
          <SecondaryItem
            item={{ id: 'aiskills', label: 'AiSkillsFinder', Icon: Sparkles, href: '/aiskillsfinder' }}
            active={false}
            onNavigate={onNavigate}
          />
          <SecondaryItem
            item={{ id: 'vibe', label: 'Vibe Survey', Icon: ClipboardList, href: '/vibecodesurvey/' }}
            active={false}
            onNavigate={onNavigate}
          />
        </nav>
      </div>
    </header>
  );
}
