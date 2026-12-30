import { createFileRoute } from "@tanstack/react-router";

import { AuthScreen } from "@/features/auth/components/auth-screen";
import { getPublicAuthFlags } from "@/features/auth/server-fn";
import { seoHead } from "@/lib/seo";

type SignInSearch = { invite?: string };

export const Route = createFileRoute("/sign-in")({
  validateSearch: (search: Record<string, unknown>): SignInSearch => {
    const invite = typeof search.invite === "string" ? search.invite.trim() : "";
    return {
      ...(invite.length > 0 && invite.length <= 128 ? { invite } : {}),
    };
  },
  loader: () => getPublicAuthFlags(),
  head: () =>
    seoHead({
      title: "Sign in — Cogni",
      description:
        "Sign in to your Cogni workspace to manage Spark, conversations, knowledge and integrations.",
      path: "/sign-in",
      robots: "noindex, follow",
    }),
  component: SignInRoute,
});

function SignInRoute() {
  const flags = Route.useLoaderData();
  const search = Route.useSearch();
  return <AuthScreen flags={flags} invite={search.invite} />;
}
