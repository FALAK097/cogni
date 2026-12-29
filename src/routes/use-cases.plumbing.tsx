import { createFileRoute } from "@tanstack/react-router";

import { UseCasePage } from "@/components/marketing/use-case-page";
import { getUseCasePage } from "@/components/marketing/use-case-data";
import { seoHead } from "@/lib/seo";

const useCase = getUseCasePage("plumbing")!;

export const Route = createFileRoute("/use-cases/plumbing")({
  head: () =>
    seoHead({
      title: useCase.metaTitle,
      description: useCase.metaDescription,
      path: `/use-cases/${useCase.slug}`,
    }),
  component: () => <UseCasePage useCase={useCase} />,
});
