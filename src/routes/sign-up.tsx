import { createFileRoute } from "@tanstack/react-router";

import { AuthScreen } from "@/features/auth/components/auth-screen";
import { getPublicAuthFlags } from "@/features/auth/server-fn";
import { seoHead } from "@/lib/seo";

type SignUpSearch = { invite?: string };

export const Route = createFileRoute("/sign-up")({
  validateSearch: (search: Record<string, unknown>): SignUpSearch => {
    const invite = typeof search.invite === "string" ? search.invite.trim() : "";
    return {
      ...(invite.length > 0 && invite.length <= 128 ? { invite } : {}),
    };
  },
  loader: () => getPublicAuthFlags(),
  head: () =>
    seoHead({
      title: "Create account - Cogni",
      description:
        "Create your Cogni account to build Spark, manage conversations, knowledge and integrations.",
      path: "/sign-up",
      robots: "noindex, follow",
    }),
  component: SignUpRoute,
});

function SignUpRoute() {
  const flags = Route.useLoaderData();
  const search = Route.useSearch();
  return <AuthScreen flags={flags} invite={search.invite} initialScreen="signup" />;
}
