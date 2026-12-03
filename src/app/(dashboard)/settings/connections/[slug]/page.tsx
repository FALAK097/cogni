import { notFound } from "next/navigation";

import { ContentLayout } from "@/components/app-nav/content-layout";
import { IntegrationDetail } from "@/features/integrations/components/integration-detail";
import { requireDashboardContext } from "@/lib/auth/dashboard-context";

export default async function IntegrationDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { membership } = await requireDashboardContext();
  const { slug } = await params;
  if (!/^[a-z0-9][a-z0-9._-]{0,99}$/.test(slug)) notFound();

  return (
    <ContentLayout>
      <div className="mx-auto max-w-[960px] pb-10">
        <IntegrationDetail slug={slug} canManage={membership.role === "OWNER"} />
      </div>
    </ContentLayout>
  );
}
