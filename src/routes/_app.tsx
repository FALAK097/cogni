import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, Outlet, createFileRoute, useNavigate, useRouterState } from "@tanstack/react-router";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";

import { ClientAvatar } from "@/components/brand/client-avatar";
import { CogniMascot } from "@/components/brand/cogni-mascot";
import {
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  Check,
  ChevronDown,
  Inbox,
  Loader2,
  LogOut,
  Plug,
  Plus,
  Search,
  Settings,
  Users,
  X,
} from "@/components/icons";
import { ModeToggle } from "@/components/mode-toggle";
import { CommandMenu } from "@/features/command-menu/command-menu";
import { listIntegrations } from "@/features/integrations/actions/server-fn";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { getAppShellSession, switchActiveWorkspace } from "@/features/auth/server-fn";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type NotificationItem,
} from "@/features/notifications/server-fn";
import { getSidebarState } from "@/features/shell/server-fn";
import { authClient } from "@/lib/auth/client";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app")({
  beforeLoad: async () => {
    const [session, sidebar] = await Promise.all([getAppShellSession(), getSidebarState()]);
    return { appSession: session, sidebarOpen: sidebar.sidebarOpen };
  },
  head: () => ({ meta: [{ name: "robots", content: "noindex, nofollow" }] }),
  component: AppShellLayout,
});

const PAGE_LABELS: Record<string, string> = {
  "/inbox": "Conversations",
  "/contacts": "Contacts",
  "/knowledge": "Knowledge Base",
  "/agent": "Widget",
  "/integrations": "Integrations",
  "/insights": "Dashboard",
  "/settings": "Settings",
};

type NotificationsData = {
  items: NotificationItem[];
  unreadCount: number;
};

function pageLabel(pathname: string) {
  const match = Object.keys(PAGE_LABELS).find(
    (key) => pathname === key || pathname.startsWith(`${key}/`),
  );
  return match ? PAGE_LABELS[match] : "Workspace";
}

function workspaceStatusLabel(status: string) {
  if (status === "LIVE") return "Live";
  if (status === "PAUSED") return "Paused";
  return "Setup";
}

function AppShellLayout() {
  const { sidebarOpen } = Route.useRouteContext();
  return (
    <SidebarProvider
      defaultOpen={sidebarOpen}
      className="relative h-dvh min-h-0 w-full overflow-hidden bg-surface-rail"
    >
      <AppShell />
    </SidebarProvider>
  );
}

function AppShell() {
  const { appSession } = Route.useRouteContext();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { setOpenMobile, isMobile, state } = useSidebar();
  const [switchingWorkspaceId, setSwitchingWorkspaceId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const notificationsKey = ["notifications", appSession.activeWorkspace.id] as const;
  const notificationsQuery = useQuery<NotificationsData>({
    queryKey: notificationsKey,
    queryFn: () => listNotifications(),
    refetchInterval: 15_000,
  });
  const notifications = notificationsQuery.data?.items ?? [];
  const unreadCount = notificationsQuery.data?.unreadCount ?? 0;

  const integrationsQuery = useQuery({
    queryKey: ["integrations", "availability", appSession.activeWorkspace.id],
    queryFn: () => listIntegrations(),
    staleTime: 60_000,
    retry: false,
  });
  const integrationsEnabled = integrationsQuery.data?.configured === true;
  const activeWorkspaceRole = appSession.workspaces.find(
    (workspace) => workspace.id === appSession.activeWorkspace.id,
  )?.role;
  const showIntegrations = integrationsEnabled || activeWorkspaceRole === "OWNER";
  const currentLabel = pageLabel(pathname);
  const isSwitching = switchingWorkspaceId !== null;

  useEffect(() => {
    setOpenMobile(false);
  }, [pathname, setOpenMobile]);

  async function handleNotificationClick(id: string, type: string) {
    queryClient.setQueryData<NotificationsData>(notificationsKey, (previous) => {
      if (!previous) return previous;
      const target = previous.items.find((item) => item.id === id);
      if (!target || target.readAt) return previous;
      return {
        items: previous.items.map((item) =>
          item.id === id ? { ...item, readAt: new Date().toISOString() } : item,
        ),
        unreadCount: Math.max(0, previous.unreadCount - 1),
      };
    });
    try {
      await markNotificationRead({ data: { id } });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not mark notification read.");
    }
    void queryClient.invalidateQueries({ queryKey: notificationsKey });
    await navigate({ to: type.startsWith("lead") ? "/contacts" : "/inbox" });
  }

  async function handleMarkAllRead() {
    if (markingAll) return;
    setMarkingAll(true);
    try {
      await markAllNotificationsRead();
      queryClient.setQueryData<NotificationsData>(notificationsKey, (previous) =>
        previous
          ? {
              items: previous.items.map((item) => ({
                ...item,
                readAt: item.readAt ?? new Date().toISOString(),
              })),
              unreadCount: 0,
            }
          : previous,
      );
      await queryClient.invalidateQueries({ queryKey: notificationsKey });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not mark notifications read.");
    } finally {
      setMarkingAll(false);
    }
  }

  async function handleSwitchWorkspace(workspaceId: string) {
    if (isSwitching || workspaceId === appSession.activeWorkspace.id) return;
    setSwitchingWorkspaceId(workspaceId);
    try {
      await switchActiveWorkspace({ data: { workspaceId } });
      queryClient.clear();
      window.location.replace("/inbox");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not switch workspace.");
      setSwitchingWorkspaceId(null);
    }
  }

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    try {
      const result = await authClient.signOut();
      if (result && "error" in result && result.error) {
        throw new Error(result.error.message || "Could not sign out.");
      }
      queryClient.clear();
      window.location.replace("/");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not sign out.");
      setSigningOut(false);
    }
  }

  function openCommandMenu() {
    setOpenMobile(false);
    // CommandMenu owns its dialog and listens for the global shortcut.
    window.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "k",
        metaKey: true,
        bubbles: true,
        cancelable: true,
      }),
    );
  }

  const navGroups = [
    {
      label: "Support",
      items: [
        {
          to: "/inbox" as const,
          label: "Conversations",
          icon: <Inbox className="size-4" aria-hidden="true" />,
          active: pathname.startsWith("/inbox"),
        },
        {
          to: "/contacts" as const,
          label: "Contacts",
          icon: <Users className="size-4" aria-hidden="true" />,
          active: pathname.startsWith("/contacts"),
        },
      ],
    },
    {
      label: "Spark",
      items: [
        {
          to: "/knowledge" as const,
          label: "Knowledge Base",
          icon: <BookOpen className="size-4" aria-hidden="true" />,
          active: pathname.startsWith("/knowledge"),
        },
        {
          to: "/agent" as const,
          label: "Widget",
          icon: <Bot className="size-4" aria-hidden="true" />,
          active: pathname.startsWith("/agent"),
        },
        {
          to: "/integrations" as const,
          label: "Integrations",
          icon: <Plug className="size-4" aria-hidden="true" />,
          active: pathname.startsWith("/integrations"),
          hidden: !showIntegrations,
        },
      ],
    },
    {
      label: "Insights",
      items: [
        {
          to: "/insights" as const,
          label: "Dashboard",
          icon: <BarChart3 className="size-4" aria-hidden="true" />,
          active: pathname.startsWith("/insights"),
        },
      ],
    },
  ];

  return (
    <>
      <Sidebar variant="inset" collapsible="icon" className="h-dvh">
        <SidebarHeader className="px-2.5 pt-2 pb-1 group-data-[collapsible=icon]:px-0">
          <div className="flex items-center gap-1">
            <div className="min-w-0 flex-1">
              <SidebarMenu>
                <SidebarMenuItem>
                  <DropdownMenu>
                    <Tooltip disabled={state !== "collapsed" || isMobile}>
                      <TooltipTrigger
                        render={
                          <DropdownMenuTrigger
                            render={
                              <SidebarMenuButton
                                size="lg"
                                aria-label={`Workspace: ${appSession.activeWorkspace.name}. Switch workspace`}
                                className="h-auto min-h-12 rounded-xl px-2 py-2 data-popup-open:bg-sidebar-accent group-data-[collapsible=icon]:size-11! group-data-[collapsible=icon]:min-h-11! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0 group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:py-0"
                              >
                                <ClientAvatar
                                  seed={
                                    appSession.activeWorkspace.avatarSeed ||
                                    appSession.activeWorkspace.slug
                                  }
                                  imageUrl={appSession.activeWorkspace.logo}
                                  alt=""
                                  size={30}
                                />
                                <span className="grid min-w-0 flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
                                  <span className="truncate text-sm font-semibold">
                                    {appSession.activeWorkspace.name}
                                  </span>
                                  <span className="truncate text-[11px] font-medium text-muted-foreground">
                                    {workspaceStatusLabel(appSession.activeWorkspace.status)}
                                  </span>
                                </span>
                                <ChevronDown
                                  aria-hidden="true"
                                  className="ml-auto size-3.5 shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden"
                                />
                              </SidebarMenuButton>
                            }
                          />
                        }
                      />
                      <TooltipContent side="right" align="center">
                        Switch workspace
                      </TooltipContent>
                    </Tooltip>
                    <DropdownMenuContent
                      align="start"
                      side="bottom"
                      sideOffset={6}
                      className="w-64 rounded-2xl bg-popover p-1.5 "
                    >
                      <DropdownMenuGroup>
                        <DropdownMenuLabel className="px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                          Workspaces
                        </DropdownMenuLabel>
                        {appSession.workspaces.map((workspace) => {
                          const active = workspace.id === appSession.activeWorkspace.id;
                          const switching = switchingWorkspaceId === workspace.id;
                          return (
                            <DropdownMenuItem
                              key={workspace.id}
                              disabled={isSwitching}
                              onClick={() => void handleSwitchWorkspace(workspace.id)}
                              className="flex min-h-11 items-center gap-2.5 rounded-xl px-2.5 sm:min-h-10"
                            >
                              <ClientAvatar
                                seed={workspace.avatarSeed || workspace.slug}
                                imageUrl={workspace.logo}
                                alt=""
                                size={22}
                              />
                              <span className="min-w-0 flex-1 truncate text-sm font-medium">
                                {workspace.name}
                              </span>
                              {switching ? (
                                <Loader2
                                  className="size-3.5 shrink-0 animate-spin text-muted-foreground"
                                  aria-hidden="true"
                                />
                              ) : active ? (
                                <>
                                  <Check
                                    className="size-3.5 shrink-0 text-primary"
                                    aria-hidden="true"
                                  />
                                  <span className="sr-only">Current workspace</span>
                                </>
                              ) : null}
                            </DropdownMenuItem>
                          );
                        })}
                      </DropdownMenuGroup>
                      <DropdownMenuSeparator className="bg-muted" />
                      <DropdownMenuGroup>
                        <DropdownMenuItem
                          disabled={isSwitching}
                          onClick={() =>
                            void navigate({ to: "/onboarding", search: { new: true } })
                          }
                          className="min-h-11 gap-2.5 rounded-xl px-2.5 sm:min-h-10"
                        >
                          <Plus className="size-4" aria-hidden="true" />
                          New workspace
                        </DropdownMenuItem>
                      </DropdownMenuGroup>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </SidebarMenuItem>
              </SidebarMenu>
            </div>
            {isMobile ? (
              <Tooltip>
                <TooltipTrigger
                  render={
                    <button
                      type="button"
                      onClick={() => setOpenMobile(false)}
                      aria-label="Close navigation"
                      className="flex size-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 active:scale-[0.97]"
                    >
                      <X className="size-4" aria-hidden="true" />
                    </button>
                  }
                />
                <TooltipContent side="bottom">Close navigation</TooltipContent>
              </Tooltip>
            ) : null}
          </div>
        </SidebarHeader>

        <nav aria-label="Primary" className="flex min-h-0 flex-1 flex-col">
          <SidebarContent className="min-h-0 flex-1">
            <SidebarGroup className="px-2 py-1">
              <SidebarGroupContent>
                <SidebarMenu>
                  <SidebarMenuItem>
                    <SidebarMenuButton
                      type="button"
                      onClick={openCommandMenu}
                      aria-keyshortcuts="Meta+K Control+K"
                      tooltip="Search"
                      className="min-h-11 rounded-xl px-2.5 text-muted-foreground md:min-h-9"
                    >
                      <Search className="size-4" aria-hidden="true" />
                      <span>Search</span>
                      <kbd
                        aria-hidden="true"
                        className="ml-auto hidden rounded-md bg-muted px-1.5 py-0.5 font-sans text-[10px] font-medium text-muted-foreground group-data-[collapsible=icon]:hidden md:inline-block"
                      >
                        ⌘K
                      </kbd>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>

            {navGroups.map((group) => {
              const visibleItems = group.items.filter((item) => !("hidden" in item && item.hidden));
              if (visibleItems.length === 0) return null;
              return (
                <SidebarGroup key={group.label} className="px-2 py-1">
                  <SidebarGroupLabel className="h-7 px-2.5 text-[11px] font-semibold tracking-wide text-muted-foreground/80">
                    {group.label}
                  </SidebarGroupLabel>
                  <SidebarGroupContent>
                    <SidebarMenu className="gap-0.5">
                      {visibleItems.map((item) => (
                        <SidebarMenuItem key={item.to}>
                          <SidebarMenuButton
                            render={<Link to={item.to} />}
                            isActive={item.active}
                            tooltip={item.label}
                            onClick={() => setOpenMobile(false)}
                            className="min-h-11 rounded-xl px-2.5 text-muted-foreground data-active:bg-accent data-active:text-foreground md:min-h-9"
                          >
                            {item.icon}
                            <span>{item.label}</span>
                          </SidebarMenuButton>
                        </SidebarMenuItem>
                      ))}
                    </SidebarMenu>
                  </SidebarGroupContent>
                </SidebarGroup>
              );
            })}
          </SidebarContent>

          <SidebarGroup className="px-2 py-1">
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    render={<Link to="/settings" />}
                    isActive={pathname.startsWith("/settings")}
                    tooltip="Settings"
                    onClick={() => setOpenMobile(false)}
                    className="min-h-11 rounded-xl px-2.5 text-muted-foreground data-active:bg-accent data-active:text-foreground md:min-h-9"
                  >
                    <Settings className="size-4" aria-hidden="true" />
                    <span>Settings</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </nav>

        <SidebarFooter className="px-2.5 pb-3 group-data-[collapsible=icon]:px-0">
          <SidebarMenu>
            <SidebarMenuItem>
              <DropdownMenu>
                <Tooltip disabled={state !== "collapsed" || isMobile}>
                  <TooltipTrigger
                    render={
                      <DropdownMenuTrigger
                        render={
                          <SidebarMenuButton
                            size="lg"
                            aria-label={`${appSession.user.name}. Account menu`}
                            className="h-auto min-h-12 rounded-xl px-2 py-2 data-popup-open:bg-sidebar-accent group-data-[collapsible=icon]:size-11! group-data-[collapsible=icon]:min-h-11! group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0 group-data-[collapsible=icon]:px-0 group-data-[collapsible=icon]:py-0"
                          >
                            <ClientAvatar
                              seed={appSession.user.email}
                              imageUrl={appSession.user.image}
                              alt=""
                              size={30}
                              variant="profiles"
                              shape="circle"
                            />
                            <span className="grid min-w-0 flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
                              <span className="truncate text-sm font-medium">
                                {appSession.user.name}
                              </span>
                              <span className="truncate text-[11px] text-muted-foreground">
                                {appSession.user.email}
                              </span>
                            </span>
                            <ChevronDown
                              aria-hidden="true"
                              className="ml-auto size-3.5 shrink-0 text-muted-foreground group-data-[collapsible=icon]:hidden"
                            />
                          </SidebarMenuButton>
                        }
                      />
                    }
                  />
                  <TooltipContent side="right" align="center">
                    Account menu
                  </TooltipContent>
                </Tooltip>
                <DropdownMenuContent
                  align="start"
                  side="top"
                  sideOffset={6}
                  className="w-60 rounded-2xl bg-popover p-1.5 "
                >
                  <DropdownMenuGroup>
                    <DropdownMenuLabel className="truncate px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                      {appSession.user.email}
                    </DropdownMenuLabel>
                    <DropdownMenuItem
                      onClick={() => void navigate({ to: "/onboarding", search: { new: true } })}
                      className="min-h-11 gap-2.5 rounded-xl px-2.5 sm:min-h-10"
                    >
                      <CogniMascot size={22} mood="idle" trackCursor={false} />
                      Set up a workspace
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator className="bg-muted" />
                  <DropdownMenuGroup>
                    <DropdownMenuItem
                      disabled={signingOut}
                      onClick={() => void handleSignOut()}
                      className="min-h-11 gap-2.5 rounded-xl px-2.5 text-muted-foreground sm:min-h-10"
                    >
                      {signingOut ? (
                        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <LogOut className="size-4" aria-hidden="true" />
                      )}
                      {signingOut ? "Signing out…" : "Sign out"}
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
        <SidebarRail />
      </Sidebar>

      <SidebarInset className="min-w-0 overflow-hidden bg-background shadow-none ring-0 md:peer-data-[variant=inset]:m-2 md:peer-data-[variant=inset]:ml-0 md:peer-data-[variant=inset]:rounded-2xl">
        <header className="flex h-12 shrink-0 items-center gap-2 px-4 sm:px-6">
          <SidebarTrigger className="-ml-1 size-11 shrink-0 text-muted-foreground md:size-8" />
          <Breadcrumb className="min-w-0">
            <BreadcrumbList className="flex-nowrap text-[13px]">
              <BreadcrumbItem className="hidden min-w-0 sm:inline-flex">
                <BreadcrumbLink
                  render={<Link to="/inbox" search={{}} />}
                  className="truncate text-muted-foreground"
                >
                  {appSession.activeWorkspace.name}
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator className="hidden sm:block" />
              <BreadcrumbItem className="min-w-0">
                <BreadcrumbPage className="truncate font-medium">{currentLabel}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <div className="ml-auto flex shrink-0 items-center gap-1">
            <DropdownMenu>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <DropdownMenuTrigger
                      render={
                        <button
                          type="button"
                          aria-label={
                            unreadCount > 0
                              ? `Notifications, ${unreadCount} unread`
                              : "Notifications"
                          }
                          className="relative flex size-11 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 active:scale-[0.95] sm:size-9"
                        >
                          <Bell className="size-4" aria-hidden="true" />
                          {unreadCount > 0 ? (
                            <span
                              aria-hidden="true"
                              className="absolute top-2.5 right-2.5 size-1.5 rounded-full bg-primary sm:top-2 sm:right-2"
                            />
                          ) : null}
                        </button>
                      }
                    />
                  }
                />
                <TooltipContent side="bottom" align="end">
                  Notifications
                </TooltipContent>
              </Tooltip>
              <DropdownMenuContent
                align="end"
                sideOffset={6}
                className="w-[320px] max-w-[calc(100vw-1.5rem)] rounded-2xl bg-popover p-0 "
              >
                <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
                  <span className="text-xs font-semibold">Notifications</span>
                  {unreadCount > 0 ? (
                    <button
                      type="button"
                      disabled={markingAll}
                      aria-busy={markingAll}
                      onClick={() => void handleMarkAllRead()}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-muted-foreground transition-colors duration-150 ease-out hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:pointer-events-none disabled:opacity-50 sm:min-h-8"
                    >
                      {markingAll ? (
                        <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                      ) : null}
                      {markingAll ? "Marking…" : "Mark all read"}
                    </button>
                  ) : null}
                </div>
                <div className="chat-scrollbar max-h-80 overflow-y-auto px-1.5 pb-1.5">
                  {notificationsQuery.isPending ? (
                    <output className="flex items-center justify-center gap-2 px-2.5 py-8 text-xs text-muted-foreground">
                      <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
                      Loading notifications…
                    </output>
                  ) : notificationsQuery.isError ? (
                    <div className="px-2.5 py-6 text-center text-xs text-muted-foreground">
                      <p>Could not load notifications.</p>
                      <button
                        type="button"
                        onClick={() => void notificationsQuery.refetch()}
                        className="mt-2 min-h-11 rounded-lg px-2 text-xs font-medium text-foreground underline underline-offset-2 hover:bg-muted sm:min-h-8"
                      >
                        Try again
                      </button>
                    </div>
                  ) : notifications.length === 0 ? (
                    <div className="px-2.5 py-8 text-center text-xs text-muted-foreground">
                      No notifications
                    </div>
                  ) : (
                    notifications.map((item) => (
                      <DropdownMenuItem
                        key={item.id}
                        onClick={() => void handleNotificationClick(item.id, item.type)}
                        className={cn(
                          "flex min-h-11 w-full flex-col items-start gap-0.5 rounded-xl px-2.5 py-2 text-left",
                          !item.readAt && "bg-muted",
                        )}
                      >
                        <span className="flex w-full items-center gap-2">
                          <span className="min-w-0 flex-1 truncate text-xs font-semibold">
                            {item.title}
                          </span>
                          {!item.readAt ? (
                            <>
                              <span
                                aria-hidden="true"
                                className="size-1.5 shrink-0 rounded-full bg-primary"
                              />
                              <span className="sr-only">Unread</span>
                            </>
                          ) : null}
                        </span>
                        <span className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">
                          {item.body}
                        </span>
                        <time
                          dateTime={item.createdAt}
                          className="text-[10px] text-muted-foreground/80"
                        >
                          {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                        </time>
                      </DropdownMenuItem>
                    ))
                  )}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
            <ModeToggle />
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <Outlet />
        </div>
      </SidebarInset>

      <CommandMenu showIntegrations={showIntegrations} />
    </>
  );
}
