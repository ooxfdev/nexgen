import { t } from "@/core/i18n";
import { Card } from "@/core/ui/card";
import { RecheckMembershipButton } from "../_components/recheck-membership-button";

export default function MembershipUnavailablePage() {
  return (
    <main className="nexgen-grid grid min-h-screen place-items-center px-4 py-10">
      <Card className="w-full max-w-lg p-7">
        <p className="text-xs font-semibold uppercase tracking-[.13em] text-[var(--text-subtle)]">{t("access.verificationLabel")}</p>
        <h1 className="mt-4 text-2xl font-semibold tracking-[-.03em]">{t("access.unavailableTitle")}</h1>
        <p className="mt-3 text-sm leading-6 text-[var(--text-muted)]">{t("access.unavailableDescription")}</p>
        <div className="mt-7"><RecheckMembershipButton /></div>
      </Card>
    </main>
  );
}
