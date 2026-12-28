import { useState } from "react";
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
  LogOut,
  Plug,
  Plus,
  Search,
  Settings,
  Users,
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
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { getAppShellSession, switchActiveWorkspace } from "@/features/auth/server-fn";
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/features/notifications/server-fn";
import { authClient } from "@/lib/auth/client";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app")({
  beforeLoad: async () => {
    const session = await getAppShellSession();
    return { appSession: session };
  },
  component: AppShellLayout,
});

const PAGE_LABELS: Record<string, string> = {
  "/inbox": "Conversations",
  "/leads": "Contacts",
  "/knowledge": "Knowledge Base",
  "/agent": "Widget",
  "/integrations": "Integrations",
  "/insights": "Dashboard",
  "/settings": "Settings",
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
  const { appSession } = Route.useRouteContext();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [switchingWorkspaceId, setSwitchingWorkspaceId] = useState<string | null>(null);

  const notificationsQuery = useQuery({
    queryKey: ["notifications", appSession.activeWorkspace.id],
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

  async function handleNotificationClick(id: string, type: string) {
    void markNotificationRead({ data: { id } }).then(() =>
      queryClient.invalidateQueries({ queryKey: ["notifications", appSession.activeWorkspace.id] }),
    );
    await navigate({ to: type.startsWith("lead") ? "/leads" : "/inbox" });
  }

  async function handleMarkAllRead() {
    await markAllNotificationsRead();
    await queryClient.invalidateQueries({
      queryKey: ["notifications", appSession.activeWorkspace.id],
    });
  }

  async function handleSwitchWorkspace(workspaceId: string) {
    if (workspaceId === appSession.activeWorkspace.id) return;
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
    await authClient.signOut();
    queryClient.clear();
    window.location.replace("/");
  }

  const navGroups = [
    {
      label: "Support",
      items: [
        {
          to: "/inbox" as const,
          label: "Conversations",
          icon: <Inbox className="size-4" />,
          active: pathname.startsWith("/inbox"),
        },
        {
          to: "/leads" as const,
          label: "Contacts",
          icon: <Users className="size-4" />,
          active: pathname.startsWith("/leads"),
        },
      ],
    },
    {
      label: "Agent",
      items: [
        {
          to: "/knowledge" as const,
          label: "Knowledge Base",
          icon: <BookOpen className="size-4" />,
          active: pathname.startsWith("/knowledge"),
        },
        {
          to: "/agent" as const,
          label: "Widget",
          icon: <Bot className="size-4" />,
          active: pathname.startsWith("/agent"),
        },
        {
          to: "/integrations" as const,
          label: "Integrations",
          icon: <Plug className="size-4" />,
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
          icon: <BarChart3 className="size-4" />,
          active: pathname.startsWith("/insights"),
        },
      ],
    },
  ];

  return (
    <SidebarProvider className="relative h-dvh min-h-0 w-full overflow-hidden bg-surface-rail">
      <Sidebar variant="inset" collapsible="icon" className="h-dvh">
        <SidebarHeader className="px-2.5 pt-2 pb-1">
          <SidebarMenu>
            <SidebarMenuItem>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <SidebarMenuButton
                      size="lg"
                      className="h-auto min-h-12 rounded-xl px-2 py-2 data-popup-open:bg-sidebar-accent"
                    />
                  }
                >
                  <ClientAvatar
                    seed={appSession.activeWorkspace.avatarSeed || appSession.activeWorkspace.slug}
                    imageUrl={appSession.activeWorkspace.logo}
                    alt={appSession.activeWorkspace.name}
                    size={30}
                  />
                  <span className="grid min-w-0 flex-1 text-left leading-tight">
                    <span className="truncate text-sm font-semibold">
                      {appSession.activeWorkspace.name}
                    </span>
                    <span className="truncate text-[11px] font-medium text-muted-foreground">
                      {workspaceStatusLabel(appSession.activeWorkspace.status)}
                    </span>
                  </span>
                  <ChevronDown className="ml-auto size-3.5 shrink-0 text-muted-foreground" />
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="start"
                  side="bottom"
                  sideOffset={6}
                  className="w-64 rounded-2xl bg-popover p-1.5 shadow-none ring-0"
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
                          disabled={switching}
                          onClick={() => void handleSwitchWorkspace(workspace.id)}
                          className="flex min-h-10 items-center gap-2.5 rounded-xl px-2.5"
                        >
                          <ClientAvatar
                            seed={workspace.slug}
                            imageUrl={workspace.logo}
                            alt={workspace.name}
                            size={22}
                          />
                          <span className="min-w-0 flex-1 truncate text-sm font-medium">
                            {workspace.name}
                          </span>
                          {active && <Check className="size-3.5 shrink-0 text-primary" />}
                        </DropdownMenuItem>
                      );
                    })}
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator className="bg-muted" />
                  <DropdownMenuGroup>
                    <DropdownMenuItem
                      onClick={() => void navigate({ to: "/onboarding", search: { new: true } })}
                      className="min-h-10 gap-2.5 rounded-xl px-2.5"
                    >
                      <Plus className="size-4" />
                      New workspace
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator className="bg-muted" />
                  <DropdownMenuGroup>
                    <DropdownMenuItem
                      onClick={() => void navigate({ to: "/settings" })}
                      className="min-h-10 gap-2.5 rounded-xl px-2.5"
                    >
                      <Settings className="size-4" />
                      Workspace settings
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        <SidebarContent aria-label="Workspace">
          <SidebarGroup className="px-2 py-1">
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    render={<Link to="/inbox" search={{}} />}
                    className="min-h-9 rounded-xl px-2.5 text-muted-foreground data-active:text-foreground"
                  >
                    <Search className="size-4" />
                    <span>Search</span>
                    <kbd className="ml-auto hidden rounded-md bg-background px-1.5 py-0.5 font-sans text-[10px] font-medium text-muted-foreground group-data-[collapsible=icon]:hidden md:inline-block">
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
                          className="min-h-9 rounded-xl px-2.5 text-muted-foreground data-active:bg-accent data-active:text-foreground"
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

        <SidebarFooter className="px-2.5 pb-3">
          <SidebarMenu>
            <SidebarMenuItem>
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <SidebarMenuButton
                      size="lg"
                      className="h-auto min-h-12 rounded-xl px-2 py-2 data-popup-open:bg-sidebar-accent"
                    />
                  }
                >
                  <ClientAvatar
                    seed={appSession.user.email}
                    imageUrl={appSession.user.image}
                    alt={appSession.user.name}
                    size={30}
                    variant="profiles"
                    shape="circle"
                  />
                  <span className="grid min-w-0 flex-1 text-left leading-tight">
                    <span className="truncate text-sm font-medium">{appSession.user.name}</span>
                    <span className="truncate text-[11px] text-muted-foreground">
                      {appSession.user.email}
                    </span>
                  </span>
                  <ChevronDown className="ml-auto size-3.5 shrink-0 text-muted-foreground" />
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="start"
                  side="top"
                  sideOffset={6}
                  className="w-60 rounded-2xl bg-popover p-1.5 shadow-none ring-0"
                >
                  <DropdownMenuGroup>
                    <DropdownMenuLabel className="px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">
                      {appSession.user.email}
                    </DropdownMenuLabel>
                    <DropdownMenuItem
                      onClick={() => void navigate({ to: "/settings" })}
                      className="min-h-10 gap-2.5 rounded-xl px-2.5"
                    >
                      <Settings className="size-4" />
                      Settings
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() => void navigate({ to: "/onboarding", search: { new: true } })}
                      className="min-h-10 gap-2.5 rounded-xl px-2.5"
                    >
                      <CogniMascot size={16} mood="idle" trackCursor={false} />
                      Set up a workspace
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator className="bg-muted" />
                  <DropdownMenuGroup>
                    <DropdownMenuItem
                      onClick={() => void handleSignOut()}
                      className="min-h-10 gap-2.5 rounded-xl px-2.5 text-muted-foreground"
                    >
                      <LogOut className="size-4" />
                      Sign out
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="min-w-0 overflow-hidden bg-background shadow-none ring-0 md:peer-data-[variant=inset]:m-2 md:peer-data-[variant=inset]:ml-0 md:peer-data-[variant=inset]:rounded-2xl">
        <header className="flex h-12 shrink-0 items-center gap-2 px-4 sm:px-6">
          <SidebarTrigger className="-ml-1 text-muted-foreground" />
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
              <BreadcrumbItem>
                <BreadcrumbPage className="truncate font-medium">{currentLabel}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <div className="ml-auto flex items-center gap-1">
            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <button
                    type="button"
                    aria-label={
                      unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"
                    }
                    className="relative flex size-9 items-center justify-center rounded-full text-muted-foreground transition-[background-color,color,transform] duration-150 ease-out hover:bg-muted hover:text-foreground active:scale-[0.95]"
                  >
                    <Bell className="size-4" />
                    {unreadCount > 0 ? (
                      <span className="absolute top-2 right-2 size-1.5 rounded-full bg-primary" />
                    ) : null}
                  </button>
                }
              />
              <DropdownMenuContent
                align="end"
                sideOffset={6}
                className="w-[320px] rounded-2xl bg-popover p-0 shadow-none ring-0"
              >
                <div className="flex items-center justify-between px-3.5 py-3">
                  <span className="text-xs font-semibold">Notifications</span>
                  {unreadCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => void handleMarkAllRead()}
                      className="min-h-8 rounded-lg px-2 text-xs font-medium text-muted-foreground transition-colors duration-150 ease-out hover:bg-muted hover:text-foreground"
                    >
                      Mark all read
                    </button>
                  ) : null}
                </div>
                <div className="chat-scrollbar max-h-80 overflow-y-auto px-1.5 pb-1.5">
                  {notifications.length === 0 ? (
                    <div className="px-2.5 py-8 text-center text-xs text-muted-foreground">
                      No notifications
                    </div>
                  ) : (
                    notifications.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => void handleNotificationClick(item.id, item.type)}
                        className={cn(
                          "flex min-h-11 w-full flex-col items-start gap-0.5 rounded-xl px-2.5 py-2 text-left transition-colors duration-150 ease-out hover:bg-muted",
                          !item.readAt && "bg-surface-subtle",
                        )}
                      >
                        <span className="flex w-full items-center gap-2">
                          <span className="min-w-0 flex-1 truncate text-xs font-semibold">
                            {item.title}
                          </span>
                          {!item.readAt ? (
                            <span className="size-1.5 shrink-0 rounded-full bg-primary" />
                          ) : null}
                        </span>
                        <span className="line-clamp-2 text-[11px] leading-snug text-muted-foreground">
                          {item.body}
                        </span>
                        <span className="text-[10px] text-muted-foreground/80">
                          {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                        </span>
                      </button>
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
    </SidebarProvider>
  );
}
