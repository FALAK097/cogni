import { createServerFn } from "@tanstack/react-start";
import { getCookie } from "@tanstack/react-start/server";

import { SIDEBAR_COOKIE_NAME } from "@/stores/ui-store";

export const getSidebarState = createServerFn({ method: "GET" }).handler(async () => {
  const value = getCookie(SIDEBAR_COOKIE_NAME);
  return {
    sidebarOpen: value !== "false",
  };
});
