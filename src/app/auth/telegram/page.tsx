import Link from "next/link";
import { createTranslator } from "@/core/i18n";
import { ButtonLink } from "@/core/ui/button";
import { Card } from "@/core/ui/card";

export default function TelegramAuthPage() {
  const t = createTranslator();

  return (
    <main className="nexgen-grid grid min-h-screen place-items-center px-4 py-10">
      <Card className="w-full max-w-md p-7">
        <Link href="/" className="text-xs text-[var(--text-muted)] transition hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]">
          ← {t("common.backToNexgen")}
        </Link>
        <div className="mt-6 grid h-12 w-12 place-items-center rounded-[var(--radius-lg)] border border-[color-mix(in_srgb,var(--accent)_20%,transparent)] bg-[color-mix(in_srgb,var(--accent)_8%,transparent)] font-black text-[var(--accent)]">
          N
        </div>
        <h1 className="mt-5 text-2xl font-semibold tracking-[-.03em]">{t("auth.telegram")}</h1>
        <p className="mt-2 text-sm leading-6 text-[var(--text-muted)]">{t("auth.telegramHelp")}</p>

        <div className="mt-7 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface-raised)] p-5">
          <ButtonLink href="/api/auth/telegram/oidc/start" size="lg" className="w-full">
            {t("auth.telegram")}
          </ButtonLink>
          <p className="mt-3 text-center text-xs leading-5 text-[var(--text-muted)]">{t("auth.telegramOidcSecure")}</p>
        </div>

        <p className="mt-5 text-xs leading-5 text-[var(--text-subtle)]">{t("auth.telegramServerVerified")}</p>
      </Card>
    </main>
  );
}
