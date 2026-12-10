'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react';

export interface AccountTab {
  key: string;
  label: string;
  /** Shown as a small number on the tab; 0 for none. */
  count: number;
}

interface Props {
  tabs: AccountTab[];
  /** The tab to show when the address names none (or one this member doesn't have). */
  fallback: string;
  /**
   * Each tab's content, made on the server with the page from the one set
   * of records. The Map tab's is here only when the page was asked for it:
   * it loads its own data, so it always comes from the server.
   */
  panels: Record<string, ReactNode>;
}

/**
 * The account's tab bar and the open tab. The tab stays in the address
 * (?tab=payments), so emails can link to one and Back works, but switching
 * between Books, Waitlist, Payments and Details changes the address with
 * history.pushState instead of asking the server for the page again.
 */
export default function AccountTabs({ tabs, fallback, panels }: Props) {
  const router = useRouter();
  const asked = useSearchParams().get('tab');
  const tab = asked && tabs.some((t) => t.key === asked) ? asked : fallback;

  // A tab whose content didn't come with the page (Map, reached with Back
  // from another tab): ask the server for it.
  const missing = !(tab in panels);
  useEffect(() => {
    if (missing) router.refresh();
  }, [missing, router]);

  /** A plain click: switch here. Ctrl/Cmd-click etc. still open a new tab. */
  function onTabClick(event: ReactMouseEvent<HTMLAnchorElement>, key: string) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const url = `/account?tab=${key}`;
    if (key !== 'map' && key in panels) {
      if (key !== tab) window.history.pushState(null, '', url);
    } else {
      router.push(url, { scroll: false });
    }
  }

  return (
    <div className="account-drawer">
      <nav className="account-tabs" aria-label="Your account">
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={`/account?tab=${t.key}`}
            className="account-tab"
            aria-current={t.key === tab ? 'page' : undefined}
            scroll={false}
            onClick={(event) => onTabClick(event, t.key)}
          >
            {t.label}
            {t.count > 0 && <span className="account-tab-count">{t.count}</span>}
          </Link>
        ))}
      </nav>
      <div className="account-panel">{panels[tab] ?? null}</div>
    </div>
  );
}
