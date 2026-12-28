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
  Building2,
  ChevronDown,
  Inbox,
  LogOut,
  Menu,
  Plug,
  Plus,
  Settings,
} from "@/components/icons";
import { ModeToggle } from "@/components/mode-toggle";
import { CommandMenu } from "@/features/command-menu/command-menu";
import { listIntegrations } from "@/features/integrations/actions/server-fn";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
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

function AppShellLayout() {
  const { appSession } = Route.useRouteContext();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [collapsed, setCollapsed] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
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

  async function handleNotificationClick(id: string, type: string) {
    void markNotificationRead({ data: { id } }).then(() =>
      queryClient.invalidateQueries({ queryKey: ["notifications", appSession.activeWorkspace.id] }),
    );
    await navigate({ to: type.startsWith("lead") ? "/leads" : "/inbox" });
    setMobileMoreOpen(false);
  }

  async function handleMarkAllRead() {
    await markAllNotificationsRead();
    await queryClient.invalidateQueries({
      queryKey: ["notifications", appSession.activeWorkspace.id],
    });
  }

  async function handleSwitchWorkspace(workspaceId: string) {
    if (workspaceId === appSession.activeWorkspace.id) return;
    try {
      await switchActiveWorkspace({ data: { workspaceId } });
      queryClient.clear();
      window.location.replace("/insights");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not switch workspace.");
    }
  }

  async function handleSignOut() {
    await authClient.signOut();
    queryClient.clear();
    window.location.replace("/");
  }

  const sidebarContent = (onNavigate?: () => void) => (
    <div
      className={cn(
        "flex h-full flex-col bg-surface-rail text-sidebar-foreground",
        collapsed &&
          !onNavigate &&
          "[&>div:first-child]:flex-col [&>div:first-child]:h-auto [&>div:last-child]:flex-col [&_.truncate]:sr-only",
      )}
    >
      {/* Workspace switcher + flat icon-only New action */}
      <div className="flex h-14 items-center justify-between gap-1 px-3">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-lg px-1.5 text-left transition-colors duration-150 ease-out hover:bg-sidebar-accent active:scale-[0.98]"
              >
                <ClientAvatar
                  seed={appSession.activeWorkspace.avatarSeed || appSession.activeWorkspace.slug}
                  imageUrl={appSession.activeWorkspace.logo}
                  alt={appSession.activeWorkspace.name}
                  size={24}
                  variant="bauhaus"
                />
                <span className="truncate text-sm font-semibold">
                  {appSession.activeWorkspace.name}
                </span>
                {(!collapsed || onNavigate) && (
                  <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
                )}
              </button>
            }
          />
          <DropdownMenuContent align="start" className="w-60 border-0 shadow-none ring-0">
            {appSession.workspaces.map((ws) => (
              <DropdownMenuItem
                key={ws.id}
                onClick={() => {
                  void handleSwitchWorkspace(ws.id);
                  onNavigate?.();
                }}
                className="flex min-h-10 items-center gap-2"
              >
                <ClientAvatar seed={ws.slug} imageUrl={ws.logo} alt={ws.name} size={20} />
                <span className="min-w-0 flex-1 truncate">{ws.name}</span>
                <span className="text-[11px] font-medium text-muted-foreground">{ws.status}</span>
              </DropdownMenuItem>
            ))}
            {appSession.isAdmin && (
              <>
                <DropdownMenuSeparator className="bg-accent" />
                <DropdownMenuItem
                  onClick={() => {
                    onNavigate?.();
                    void navigate({ to: "/agency" });
                  }}
                  className="min-h-10"
                >
                  <Plus className="mr-2 size-4" />
                  New demo
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        {appSession.isAdmin && (
          <Link
            to="/agency"
            onClick={onNavigate}
            aria-label="New demo"
            className="flex size-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-[color,transform] duration-150 ease-out hover:text-foreground active:scale-[0.95]"
          >
            <Plus className="size-4" />
          </Link>
        )}
      </div>

      {/* Navigation */}
      <nav
        aria-label="Workspace"
        className="chat-scrollbar flex-1 space-y-5 overflow-y-auto px-2.5 py-2 text-[13px]"
      >
        <div className="space-y-0.5">
          {appSession.isAdmin && (
            <NavRow
              to="/agency"
              active={pathname.startsWith("/agency")}
              label="Agency"
              compact={collapsed && !onNavigate}
              icon={<Building2 className="size-4" />}
              onClick={onNavigate}
            />
          )}
          <NavRow
            to="/insights"
            active={pathname.startsWith("/insights")}
            label="Dashboard"
            icon={<BarChart3 className="size-4" />}
            onClick={onNavigate}
            compact={collapsed && !onNavigate}
          />
          <NavRow
            to="/inbox"
            active={pathname.startsWith("/inbox") || pathname.startsWith("/leads")}
            label="Conversations"
            icon={<Inbox className="size-4" />}
            onClick={onNavigate}
            compact={collapsed && !onNavigate}
          />
          <NavRow
            to="/knowledge"
            active={pathname.startsWith("/knowledge")}
            label="Knowledge Base"
            icon={<BookOpen className="size-4" />}
            onClick={onNavigate}
            compact={collapsed && !onNavigate}
          />
          <NavRow
            to="/agent"
            active={pathname.startsWith("/agent")}
            label="Widget"
            icon={<CogniMascot size={18} mood="idle" trackCursor={false} />}
            onClick={onNavigate}
            compact={collapsed && !onNavigate}
          />
          {showIntegrations && (
            <NavRow
              to="/integrations"
              active={pathname.startsWith("/integrations")}
              label="Integrations"
              icon={<Plug className="size-4" />}
              onClick={onNavigate}
              compact={collapsed && !onNavigate}
            />
          )}
        </div>
      </nav>

      {!onNavigate && (
        <button
          type="button"
          className="mx-2 min-h-11 rounded-lg text-xs hover:bg-muted"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => setCollapsed(!collapsed)}
        >
          {collapsed ? "→" : "← Collapse"}
        </button>
      )}
      {/* Bottom account + flat theme & notification buttons */}
      <div className="flex items-center justify-between gap-1 px-2.5 py-2.5">
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <button
                type="button"
                className="flex min-h-10 min-w-0 flex-1 items-center gap-2 rounded-lg px-1.5 text-left text-xs transition-colors duration-150 ease-out hover:bg-sidebar-accent active:scale-[0.98]"
              >
                <ClientAvatar
                  seed={appSession.user.email}
                  imageUrl={appSession.user.image}
                  alt={appSession.user.name}
                  size={24}
                  variant="profiles"
                  shape="circle"
                />
                <span className="truncate font-medium">{appSession.user.name}</span>
              </button>
            }
          />
          <DropdownMenuContent align="start" className="w-56 border-0 shadow-none ring-0">
            <div className="px-2.5 py-1.5">
              <div className="truncate text-xs font-semibold">{appSession.user.name}</div>
              <div className="truncate text-[11px] text-muted-foreground">
                {appSession.user.email}
              </div>
            </div>
            <DropdownMenuSeparator className="bg-accent" />
            <DropdownMenuItem
              onClick={() => {
                onNavigate?.();
                void navigate({ to: "/settings" });
              }}
              className="min-h-10"
            >
              <Settings className="mr-2 size-4" />
              Settings
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => void handleSignOut()} className="min-h-10">
              <LogOut className="mr-2 size-4" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <div className={cn("flex shrink-0 items-center", collapsed && !onNavigate && "flex-col")}>
          <ModeToggle />
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <button
                  type="button"
                  aria-label={
                    unreadCount > 0 ? `Notifications, ${unreadCount} unread` : "Notifications"
                  }
                  className="relative flex size-10 items-center justify-center rounded-lg text-muted-foreground transition-[color,transform] duration-150 ease-out hover:text-foreground active:scale-[0.95]"
                >
                  <Bell className="size-4" />
                  {unreadCount > 0 ? (
                    <span className="absolute top-2 right-2 size-1.5 rounded-full bg-tag-fg" />
                  ) : null}
                </button>
              }
            />
            <DropdownMenuContent align="end" className="w-[320px] border-0 p-0 shadow-none ring-0">
              <div className="flex items-center justify-between px-3 py-2.5">
                <span className="text-xs font-semibold">Notifications</span>
                {unreadCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => void handleMarkAllRead()}
                    className="min-h-8 rounded-lg px-2 text-xs font-medium text-muted-foreground transition-colors duration-150 ease-out hover:bg-accent hover:text-foreground"
                  >
                    Mark all read
                  </button>
                ) : null}
              </div>
              <div className="chat-scrollbar max-h-80 overflow-y-auto px-1.5 pb-1.5">
                {notifications.length === 0 ? (
                  <div className="px-2.5 py-6 text-center text-xs text-muted-foreground">
                    No notifications
                  </div>
                ) : (
                  notifications.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => void handleNotificationClick(item.id, item.type)}
                      className={cn(
                        "flex w-full min-h-11 flex-col items-start gap-0.5 rounded-lg px-2.5 py-2 text-left transition-colors duration-150 ease-out hover:bg-accent",
                        !item.readAt && "bg-surface-subtle",
                      )}
                    >
                      <span className="flex w-full items-center gap-2">
                        <span className="min-w-0 flex-1 truncate text-xs font-semibold">
                          {item.title}
                        </span>
                        {!item.readAt ? (
                          <span className="size-1.5 shrink-0 rounded-full bg-tag-fg" />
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
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh w-full overflow-hidden bg-background">
      <aside className={cn("hidden shrink-0 md:block", collapsed ? "w-16" : "w-[228px]")}>
        {sidebarContent()}
      </aside>

      <main className="flex min-w-0 flex-1 flex-col overflow-hidden pb-16 md:pb-0">
        <div className="min-h-0 flex-1 overflow-y-auto">
          <Outlet />
        </div>
      </main>

      <nav
        aria-label="Mobile"
        className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-center justify-around bg-surface-rail px-2 md:hidden"
      >
        <MobileTab
          to="/inbox"
          active={pathname.startsWith("/inbox") || pathname.startsWith("/leads")}
          label="Conversations"
          icon={<Inbox className="size-5" />}
        />
        <MobileTab
          to="/knowledge"
          active={pathname.startsWith("/knowledge")}
          label="Knowledge"
          icon={<BookOpen className="size-5" />}
        />
        <MobileTab
          to="/agent"
          active={pathname.startsWith("/agent")}
          label="Widget"
          icon={<Bot className="size-5" />}
        />
        <Sheet open={mobileMoreOpen} onOpenChange={setMobileMoreOpen}>
          <SheetTrigger
            render={
              <button
                type="button"
                className="flex min-h-11 min-w-16 flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-medium text-muted-foreground transition-[color,transform] duration-150 ease-out active:scale-[0.95]"
              >
                <Menu className="size-5" />
                More
              </button>
            }
          />
          <SheetContent side="left" className="w-[260px] border-0 p-0 shadow-none">
            <SheetHeader className="sr-only">
              <SheetTitle>Navigation</SheetTitle>
            </SheetHeader>
            {sidebarContent(() => setMobileMoreOpen(false))}
          </SheetContent>
        </Sheet>
      </nav>

      <CommandMenu isAdmin={appSession.isAdmin} showIntegrations={showIntegrations} />
    </div>
  );
}

function NavRow({
  to,
  active,
  label,
  icon,
  onClick,
  compact,
}: {
  compact?: boolean;
  to:
    | "/agency"
    | "/agent"
    | "/inbox"
    | "/leads"
    | "/knowledge"
    | "/integrations"
    | "/insights"
    | "/settings";
  active: boolean;
  label: string;
  icon: React.ReactNode;
  onClick?: () => void;
}) {
  return (
    <Link
      to={to}
      onClick={onClick}
      aria-label={label}
      title={compact ? label : undefined}
      className={cn(
        "flex min-h-9 items-center gap-2.5 rounded-lg px-2.5 font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.98]",
        active
          ? "bg-sidebar-accent text-sidebar-accent-foreground"
          : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
      )}
    >
      <span className="flex size-4 shrink-0 items-center justify-center">{icon}</span>
      {!compact && <span className="truncate">{label}</span>}
    </Link>
  );
}

function MobileTab({
  to,
  active,
  label,
  icon,
}: {
  to: "/inbox" | "/knowledge" | "/agent";
  active: boolean;
  label: string;
  icon: React.ReactNode;
}) {
  return (
    <Link
      to={to}
      className={cn(
        "flex min-h-11 min-w-16 flex-col items-center justify-center gap-0.5 rounded-lg text-[11px] font-medium transition-[color,transform] duration-150 ease-out active:scale-[0.95]",
        active ? "text-primary" : "text-muted-foreground",
      )}
    >
      {icon}
      {label}
    </Link>
  );
}
