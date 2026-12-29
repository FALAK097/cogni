import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/leads")({
  beforeLoad: ({ location }) => {
    throw redirect({ href: `/contacts${location.searchStr}`, replace: true });
  },
});
