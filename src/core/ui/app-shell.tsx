import type { ReactNode } from "react";
import Link from "next/link";
import { createTranslator, type Locale } from "@/core/i18n";
import { Badge } from "./badge";
import { Button, ButtonLink } from "./button";
import { Icon } from "./icon";
import { IconButton } from "./icon-button";

const mobileNav = [
  ["home", "nav.home", "home", "/"],
  ["library", "nav.library", "discover", "/library"],
  ["trade", "nav.trade", "trade", "#trade"],
  ["community", "nav.community", "community", "#community"],
  ["profile", "nav.profile", "profile", "#profile"]
] as const;

const desktopNav = [
  ["home", "nav.home", "home", "/"],
  ["community", "nav.community", "community", "#community"],
  ["library", "nav.library", "discover", "/library"],
  ["trade", "nav.trade", "trade", "#trade"]
] as const;

type AppShellViewer = {
  telegramUsername: string | null;
  firstName: string;
};

type ActiveNav = "home" | "library";

export function AppShell({
  children,
  viewer,
  locale,
  accountActions,
  activeNav = "home"
}: {
  children: ReactNode;
  viewer: AppShellViewer;
  locale: Locale;
  accountActions?: ReactNode;
  activeNav?: ActiveNav;
}) {
  const translate = createTranslator(locale);
  const identityLabel = viewer.telegramUsername
    ? `@${viewer.telegramUsername}`
    : viewer.firstName || translate("auth.memberFallback");

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[var(--sidebar-width)] border-r border-[var(--border)] bg-[color-mix(in_srgb,var(--bg)_95%,transparent)] px-4 py-5 backdrop-blur-xl lg:flex lg:flex-col">
        <div className="flex items-center gap-3 px-2">
          <div className="grid h-9 w-9 place-items-center rounded-[var(--radius-md)] border border-[color-mix(in_srgb,var(--accent)_22%,transparent)] bg-[color-mix(in_srgb,var(--accent)_8%,transparent)] text-[var(--accent)]">
            <span className="text-sm font-black">N</span>
          </div>
          <div>
            <p className="text-[15px] font-bold tracking-[.06em]">{translate("brand.name")}</p>
            <p className="text-[10px] uppercase tracking-[.13em] text-[var(--text-subtle)]">{translate("home.traderWorkspaceLabel")}</p>
          </div>
        </div>

        <nav className="mt-8 space-y-1" aria-label={translate("home.workspaceNav")}>
          {desktopNav.map(([navKey, label, icon, href]) => {
            const active = navKey === activeNav;
            return (
              <Link
                key={navKey}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 items-center gap-3 rounded-[var(--radius-md)] px-3 text-sm transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
                  active
                    ? "bg-[var(--surface-active)] text-[var(--text)]"
                    : "text-[var(--text-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--text)]"
                }`}
              >
                <Icon name={icon} />
                <span>{translate(label)}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-7 border-t border-[var(--border)] pt-6">
          <p className="px-3 text-[10px] font-bold uppercase tracking-[.14em] text-[var(--text-subtle)]">{translate("home.workspaceNav")}</p>
          <div className="mt-2 space-y-1 text-sm text-[var(--text-muted)]">
            {(["nav.prop", "nav.broker", "nav.ai"] as const).map((key) => (
              <div key={key} className="flex items-center justify-between rounded-[var(--radius-md)] px-3 py-2.5">
                <span>{translate(key)}</span>
                <span className="text-[9px] uppercase text-[var(--text-subtle)]">{translate("common.later")}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-auto rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-4">
          <div className="flex items-center justify-between">
            <Badge tone="positive">{translate("home.releaseValue")}</Badge>
            <span className="h-2 w-2 rounded-full bg-[var(--accent)]" aria-hidden="true" />
          </div>
          <p className="mt-3 text-xs font-semibold">{translate("home.release")}</p>
          <p className="mt-1 text-[11px] leading-5 text-[var(--text-muted)]">{translate("home.releaseDetail")}</p>
        </div>
      </aside>

      <div className="lg:pl-[var(--sidebar-width)]">
        <header className="sticky top-0 z-20 border-b border-[var(--border)] bg-[color-mix(in_srgb,var(--bg)_82%,transparent)] backdrop-blur-xl">
          <div className="mx-auto flex h-[var(--header-height)] max-w-[var(--content-max)] items-center gap-4 px-4 md:px-7">
            <div className="flex items-center gap-2 lg:hidden">
              <div className="grid h-8 w-8 place-items-center rounded-[var(--radius-sm)] border border-[color-mix(in_srgb,var(--accent)_20%,transparent)] bg-[color-mix(in_srgb,var(--accent)_8%,transparent)] text-xs font-black text-[var(--accent)]">
                N
              </div>
              <span className="font-bold">{translate("brand.name")}</span>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <ButtonLink href="/search" variant="ghost" size="sm" aria-label={translate("common.search")}>
                <Icon name="search" size={15} />
                <span className="hidden sm:inline">{translate("common.search")}</span>
              </ButtonLink>
              <IconButton type="button" aria-label={translate("common.notifications")}>
                <Icon name="bell" />
              </IconButton>
              <div className="hidden items-center gap-2 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface-raised)] px-3 py-2 sm:flex">
                <span className="h-2 w-2 rounded-full bg-[var(--accent)]" aria-hidden="true" />
                <span className="max-w-36 truncate text-xs font-semibold text-[var(--text)]">{identityLabel}</span>
                <span className="text-[10px] font-semibold uppercase tracking-[.08em] text-[var(--accent)]">{translate("auth.member")}</span>
              </div>
              {accountActions}
              <form action="/api/auth/logout" method="post">
                <Button type="submit" variant="secondary" size="sm">
                  {translate("auth.logout")}
                </Button>
              </form>
            </div>
          </div>
        </header>

        <main>{children}</main>
      </div>

      <nav className="fixed inset-x-3 bottom-3 z-40 grid grid-cols-5 rounded-[var(--radius-lg)] border border-[var(--border-strong)] bg-[color-mix(in_srgb,var(--surface-overlay)_95%,transparent)] p-1.5 shadow-[var(--shadow-overlay)] backdrop-blur-xl lg:hidden" aria-label={translate("home.workspaceNav")}>
        {mobileNav.map(([navKey, label, icon, href]) => {
          const active = navKey === activeNav;
          return (
            <Link
              key={navKey}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex min-h-12 flex-col items-center justify-center gap-1 rounded-[var(--radius-md)] text-[10px] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
                active ? "bg-[var(--surface-active)] text-[var(--accent)]" : "text-[var(--text-muted)]"
              }`}
            >
              <Icon name={icon} size={17} />
              <span>{translate(label)}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
