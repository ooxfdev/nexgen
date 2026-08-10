import Link from "next/link";
import { AppShell } from "@/core/ui/app-shell";
import { Badge } from "@/core/ui/badge";
import { Card } from "@/core/ui/card";
import { Icon } from "@/core/ui/icon";
import { Input } from "@/core/ui/input";
import { Button } from "@/core/ui/button";
import { StatCard } from "@/core/ui/stat-card";
import { createTranslator } from "@/core/i18n";
import { requireActivePageAccess } from "@/identity/services/page-access";
import { getUserIdentitySummary } from "@/identity/repository/user-repository";
import { getUserInternationalPreferences } from "@/identity/repository/profile-repository";
import { RecheckMembershipButton } from "./access/_components/recheck-membership-button";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { session } = await requireActivePageAccess();
  const [identity, preferences] = await Promise.all([
    getUserIdentitySummary(session.userId),
    getUserInternationalPreferences(session.userId)
  ]);
  const t = createTranslator(preferences.locale);
  const stats = [
    [t("home.risk"), t("home.riskValue"), t("home.riskDetail"), "positive"],
    [t("home.plans"), t("home.plansValue"), t("home.plansDetail"), "neutral"],
    [t("home.review"), t("home.reviewValue"), t("home.reviewDetail"), "neutral"],
    [t("home.saved"), t("home.savedValue"), t("home.savedDetail"), "neutral"]
  ] as const;

  const actions = [
    [t("action.tradePlan"), "trade"],
    [t("action.saveResource"), "book"],
    [t("action.positionSize"), "chart"],
    [t("action.openJournal"), "journal"]
  ] as const;

  return (
    <AppShell
      viewer={{
        telegramUsername: identity.telegramUsername,
        firstName: identity.firstName
      }}
      locale={preferences.locale}
      accountActions={<RecheckMembershipButton compact locale={preferences.locale} />}
    >
      <div className="nexgen-grid mx-auto min-h-[calc(100vh-4rem)] max-w-[1440px] px-4 pb-28 pt-6 md:px-7 md:pt-8 lg:pb-10">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <div className="flex items-center gap-2">
              <Badge tone="positive">{t("status.foundation")}</Badge>
            </div>
            <h1 className="mt-4 text-3xl font-semibold tracking-[-0.045em] md:text-4xl">
              {t("home.workspace")}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--text-muted)]">
              {t("home.workspaceDescription")}
            </p>
          </div>
          <div className="relative w-full md:max-w-md">
            <span className="pointer-events-none absolute left-3.5 top-1/2 z-10 -translate-y-1/2 text-[var(--text-subtle)]">
              <Icon name="search" size={17} />
            </span>
            <Input
              aria-label={t("common.search")}
              placeholder={t("home.commandPlaceholder")}
              className="pl-10"
            />
          </div>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-3 xl:grid-cols-4">
          {stats.map(([label, value, detail, indicator]) => (
            <StatCard
              key={label}
              label={label}
              value={value}
              detail={detail}
              indicator={indicator}
            />
          ))}
        </div>

        <div className="mt-6 grid gap-4 xl:grid-cols-[1.35fr_.65fr]">
          <Card className="overflow-hidden">
            <div className="border-b border-[var(--border)] p-5 md:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[.13em] text-[var(--text-subtle)]">
                    {t("home.continue")}
                  </p>
                  <h2 className="mt-2 text-xl font-semibold tracking-[-.025em]">
                    {t("home.continueTitle")}
                  </h2>
                </div>
                <div className="hidden h-10 w-10 place-items-center rounded-xl bg-[var(--surface-raised)] text-[var(--accent)] sm:grid">
                  <Icon name="book" />
                </div>
              </div>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--text-muted)]">
                {t("home.continueDescription")}
              </p>
            </div>
            <div className="grid gap-3 p-5 md:grid-cols-3 md:p-6">
              {[
                ["01", t("home.flowDiscoverTitle"), t("home.flowDiscoverDetail")],
                ["02", t("home.flowSaveTitle"), t("home.flowSaveDetail")],
                ["03", t("home.flowResearchTitle"), t("home.flowResearchDetail")]
              ].map(([step, title, detail]) => (
                <div key={step} className="rounded-2xl border border-[var(--border)] bg-[var(--surface-raised)] p-4">
                  <span className="text-[10px] font-bold tracking-[.14em] text-[var(--accent)]">{step}</span>
                  <p className="mt-4 text-sm font-semibold">{title}</p>
                  <p className="mt-1 text-xs text-[var(--text-subtle)]">{detail}</p>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5 md:p-6">
            <div className="flex items-center justify-between">
              <p className="text-xs font-semibold uppercase tracking-[.13em] text-[var(--text-subtle)]">
                {t("home.quickActions")}
              </p>
              <Icon name="plus" size={16} />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 xl:grid-cols-1">
              {actions.map(([label, icon]) => (
                <Button
                  key={label}
                  disabled
                  variant="secondary"
                  title={t("action.disabledHint")}
                  className="min-h-14 justify-start px-3 text-left text-xs"
                >
                  <span className="grid h-8 w-8 place-items-center rounded-[var(--radius-sm)] bg-[var(--surface-hover)] text-[var(--text-muted)]">
                    <Icon name={icon} size={16} />
                  </span>
                  <span>{label}</span>
                </Button>
              ))}
            </div>
          </Card>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Card className="p-5 md:p-6" id="community">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[.13em] text-[var(--text-subtle)]">
                  {t("home.community")}
                </p>
                <h2 className="mt-3 text-lg font-semibold">{t("home.communityTitle")}</h2>
                <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">
                  {t("home.communityDescription")}
                </p>
              </div>
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--surface-raised)] text-[var(--text-muted)]">
                <Icon name="community" />
              </div>
            </div>
          </Card>

          <Card className="p-5 md:p-6">
            <p className="text-xs font-semibold uppercase tracking-[.13em] text-[var(--text-subtle)]">
              {t("brand.positioning")}
            </p>
            <div className="mt-5 flex items-center justify-between gap-5">
              <div>
                <p className="text-2xl font-semibold tracking-[-.04em]">{t("brand.tagline")}</p>
                <p className="mt-2 text-xs leading-5 text-[var(--text-muted)]">
                  {t("home.foundationStatement")}
                </p>
              </div>
              <Link
                href="/auth/telegram"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-[color-mix(in_srgb,var(--accent)_18%,transparent)] bg-[color-mix(in_srgb,var(--accent)_6%,transparent)] text-[var(--accent)]"
                aria-label={t("auth.telegram")}
              >
                <Icon name="arrow" size={17} />
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
