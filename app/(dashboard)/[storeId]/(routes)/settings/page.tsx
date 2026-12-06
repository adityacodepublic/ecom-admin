import { redirect } from "next/navigation";

import { requireStoreAccessPage } from "@/lib/api/admin-auth";
import prismadb from "@/lib/prismadb";

import { parseContact } from "@/lib/contact";
import { parseClarityApiToken, parseClarityProjectId, parseFavicon, parseGoogleAnalyticsId, parseGoogleSiteVerification, parseLogo, parseLogoOnly } from "@/lib/store-settings";
import { AnalyticsSection } from "./components/analytics-section";
import { LogoSection } from "./components/logo-section";
import { parseOrderSettings } from "@/lib/orders/settings";
import { SettingsForm } from "./components/settings-form";
import { ContactSection } from "./components/contact-section";
import { TransferCard } from "./components/transfer-card";
import { TeamRow } from "./components/team-card";
import { SettingsList } from "./components/setting-row";
import { AgentAccessCard } from "./components/agent-access-card";
import { OrderSettingsCard } from "./components/order-settings-card";
import { CustomDomainCard } from "./components/custom-domain-card";

const SettingsPage = async ({
  params,
}: {
  params: Promise<{ storeId: string }>;
}) => {
  const resolvedParams = await params;
  const userId = await requireStoreAccessPage(resolvedParams.storeId);

  const store = await prismadb.store.findUnique({
    where: {
      id: resolvedParams.storeId,
    },
    // SettingsForm is a client component: only the columns it uses (never agentAccess).
    select: { id: true, userId: true, name: true, slug: true, customDomain: true, customDomainVerified: true, settings: true },
  });

  if (!store) {
    redirect("/");
  }

  const isOwner = store.userId === userId;

  // Every section reads the store row loaded above (no second read of the same row).
  const orderSettings = parseOrderSettings(store.settings);
  const contact = parseContact(store.settings);

  return (
    <div className="flex-col">
      <div className="flex-1 space-y-4 p-4 pt-6 md:p-8">
        <SettingsForm initialData={{ id: store.id, name: store.name, slug: store.slug }}>
          <LogoSection storeId={store.id} logo={parseLogo(store.settings)} logoOnly={parseLogoOnly(store.settings)} favicon={parseFavicon(store.settings)} />
          <ContactSection storeId={store.id} initial={contact} />
          <AnalyticsSection
            storeId={store.id}
            slug={store.slug}
            clarityProjectId={parseClarityProjectId(store.settings)}
            hasApiToken={!!parseClarityApiToken(store.settings)}
            googleSiteVerification={parseGoogleSiteVerification(store.settings)}
            googleAnalyticsId={parseGoogleAnalyticsId(store.settings)}
            customDomain={store.customDomain ?? ""}
            customDomainVerified={store.customDomainVerified}
          />
        </SettingsForm>
        <h3 className="pt-4 text-lg font-semibold tracking-tight">Domain</h3>
        <CustomDomainCard storeId={store.id} initialDomain={store.customDomain} />
        <h3 className="pt-4 text-lg font-semibold tracking-tight">Orders</h3>
        <OrderSettingsCard storeId={store.id} initial={orderSettings} contact={{ phone: contact.phone, whatsapp: contact.whatsapp }} />
        <h3 className="pt-4 text-lg font-semibold tracking-tight">Agent</h3>
        <AgentAccessCard storeId={store.id} />
        <h3 className="pt-4 text-lg font-semibold tracking-tight">Ownership</h3>
        {isOwner ? (
          <TransferCard storeId={store.id} storeName={store.name} storeSlug={store.slug}>
            <TeamRow storeId={store.id} isOwner />
          </TransferCard>
        ) : (
          <SettingsList>
            <TeamRow storeId={store.id} isOwner={false} />
          </SettingsList>
        )}
      </div>
    </div>
  );
};

export default SettingsPage;
