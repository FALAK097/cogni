import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";

import {
  BarChart3,
  BookOpen,
  Bot,
  Building2,
  Clock,
  Inbox,
  Mail,
  MessageSquare,
  Plug,
  Search,
  Settings,
  User,
  Users,
  type Hugeicon,
} from "@/components/icons";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { requestInboxSearchFocus } from "@/features/inbox/search-focus";
import type { InboxFilter } from "@/features/inbox/types";
import { cn } from "@/lib/utils";

type NavTarget =
  | "/inbox"
  | "/leads"
  | "/knowledge"
  | "/agent"
  | "/integrations"
  | "/insights"
  | "/settings"
  | "/agency";

type CommandGroup = "Navigate" | "Inbox";

type CommandItem = {
  id: string;
  label: string;
  keywords: string;
  group: CommandGroup;
  icon: Hugeicon;
  run: () => void;
};

const GROUPS: CommandGroup[] = ["Navigate", "Inbox"];

const NAV_ITEMS: Array<{
  id: string;
  label: string;
  keywords: string;
  icon: Hugeicon;
  to: NavTarget;
  adminOnly?: boolean;
}> = [
  {
    id: "nav-inbox",
    label: "Conversations",
    keywords: "conversations helpdesk tickets messages",
    icon: Inbox,
    to: "/inbox",
  },
  {
    id: "nav-leads",
    label: "Conversations · Contacts",
    keywords: "contacts customers pipeline",
    icon: Users,
    to: "/leads",
  },
  {
    id: "nav-knowledge",
    label: "Knowledge Base",
    keywords: "sources documents docs",
    icon: BookOpen,
    to: "/knowledge",
  },
  {
    id: "nav-agent",
    label: "Widget",
    keywords: "cogni bot ai agent",
    icon: Bot,
    to: "/agent",
  },
  {
    id: "nav-integrations",
    label: "Integrations",
    keywords: "plugins apps webhooks",
    icon: Plug,
    to: "/integrations",
  },
  {
    id: "nav-insights",
    label: "Dashboard",
    keywords: "analytics charts reports",
    icon: BarChart3,
    to: "/insights",
  },
  {
    id: "nav-settings",
    label: "Settings",
    keywords: "workspace preferences configuration",
    icon: Settings,
    to: "/settings",
  },
  {
    id: "nav-agency",
    label: "Agency",
    keywords: "admin workspaces demos clients",
    icon: Building2,
    to: "/agency",
    adminOnly: true,
  },
];

const INBOX_FILTER_COMMANDS: Array<{
  id: string;
  label: string;
  keywords: string;
  icon: Hugeicon;
  filter: InboxFilter;
}> = [
  {
    id: "filter-all",
    label: "All conversations",
    keywords: "filter inbox all",
    icon: Inbox,
    filter: "all",
  },
  {
    id: "filter-open",
    label: "Open conversations",
    keywords: "filter inbox open",
    icon: MessageSquare,
    filter: "open",
  },
  {
    id: "filter-unread",
    label: "Unread conversations",
    keywords: "filter inbox unread",
    icon: Mail,
    filter: "unread",
  },
  {
    id: "filter-mine",
    label: "My conversations",
    keywords: "filter inbox mine assigned",
    icon: User,
    filter: "mine",
  },
  {
    id: "filter-snoozed",
    label: "Snoozed conversations",
    keywords: "filter inbox snoozed",
    icon: Clock,
    filter: "snoozed",
  },
];

export function CommandMenu({
  isAdmin,
  integrationsEnabled,
}: {
  isAdmin: boolean;
  integrationsEnabled: boolean;
}) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.repeat || event.shiftKey || event.altKey) return;
      if (!(event.metaKey || event.ctrlKey)) return;
      if (event.key.toLowerCase() !== "k") return;
      event.preventDefault();
      setQuery("");
      setActiveIndex(0);
      setOpen((previous) => !previous);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [open]);

  function handleOpenChange(nextOpen: boolean) {
    if (nextOpen) {
      setQuery("");
      setActiveIndex(0);
    }
    setOpen(nextOpen);
  }

  const items = useMemo<CommandItem[]>(() => {
    const navigationItems = NAV_ITEMS.filter(
      (item) =>
        (!item.adminOnly || isAdmin) && (item.to !== "/integrations" || integrationsEnabled),
    ).map((item): CommandItem => ({
      id: item.id,
      label: item.label,
      keywords: item.keywords,
      group: "Navigate",
      icon: item.icon,
      run: () => {
        if (item.to === "/inbox") {
          void navigate({ to: "/inbox", search: {} });
          return;
        }
        void navigate({ to: item.to });
      },
    }));

    const filterItems = INBOX_FILTER_COMMANDS.map((item): CommandItem => ({
      id: item.id,
      label: item.label,
      keywords: item.keywords,
      group: "Inbox",
      icon: item.icon,
      run: () => {
        void navigate({ to: "/inbox", search: { f: item.filter } });
      },
    }));

    const focusSearchItem: CommandItem = {
      id: "focus-search",
      label: "Search conversations",
      keywords: "inbox search find",
      group: "Inbox",
      icon: Search,
      run: () => {
        void navigate({ to: "/inbox", search: {} });
        requestInboxSearchFocus();
      },
    };

    return [...navigationItems, ...filterItems, focusSearchItem];
  }, [integrationsEnabled, isAdmin, navigate]);

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = normalizedQuery
    ? items.filter((item) =>
        `${item.label} ${item.keywords} ${item.group}`.toLowerCase().includes(normalizedQuery),
      )
    : items;
  const safeActiveIndex = filtered.length === 0 ? -1 : Math.min(activeIndex, filtered.length - 1);
  const activeItem = safeActiveIndex >= 0 ? filtered[safeActiveIndex] : null;
  const activeItemId = activeItem?.id ?? null;

  useEffect(() => {
    if (!open || !activeItemId) return;
    const element = document.getElementById(`command-menu-item-${activeItemId}`);
    element?.scrollIntoView({ block: "nearest" });
  }, [open, activeItemId]);

  function runItem(item: CommandItem) {
    setOpen(false);
    item.run();
  }

  function handleInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (filtered.length === 0) return;
      setActiveIndex((safeActiveIndex + 1) % filtered.length);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (filtered.length === 0) return;
      setActiveIndex((safeActiveIndex - 1 + filtered.length) % filtered.length);
      return;
    }
    if (event.key === "Enter") {
      event.preventDefault();
      if (activeItem) runItem(activeItem);
      return;
    }
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="top-[14%] flex max-h-[min(520px,80dvh)] max-w-[calc(100%-1.5rem)] translate-y-0 flex-col gap-0 overflow-hidden rounded-2xl bg-popover p-0 shadow-none ring-0 sm:max-w-[560px]"
      >
        <DialogHeader className="sr-only">
          <DialogTitle>Command menu</DialogTitle>
          <DialogDescription>Search navigation and inbox actions</DialogDescription>
        </DialogHeader>

        <div className="flex shrink-0 items-center gap-2 px-4">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <Input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="Search commands"
            aria-label="Search commands"
            aria-controls="command-menu-list"
            className="h-12 min-h-12 border-0 bg-transparent px-0 text-base text-foreground shadow-none placeholder:text-muted-foreground focus-visible:ring-0"
          />
          <Kbd className="hidden shrink-0 sm:inline-flex">Esc</Kbd>
        </div>

        <section
          id="command-menu-list"
          aria-label="Commands"
          className="chat-scrollbar min-h-0 flex-1 overflow-y-auto p-1.5"
        >
          {filtered.length === 0 ? (
            <div className="px-3 py-8 text-center text-xs text-muted-foreground">No commands</div>
          ) : (
            GROUPS.map((group) => {
              const groupItems = filtered.filter((item) => item.group === group);
              if (groupItems.length === 0) return null;
              return (
                <div key={group} className="mb-1 last:mb-0">
                  <div className="px-2.5 pt-2 pb-1 text-[11px] font-medium text-muted-foreground">
                    {group}
                  </div>
                  <div className="space-y-0.5">
                    {groupItems.map((item) => {
                      const index = filtered.indexOf(item);
                      const active = index === safeActiveIndex;
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          id={`command-menu-item-${item.id}`}
                          type="button"
                          aria-current={active ? "true" : undefined}
                          tabIndex={-1}
                          onMouseEnter={() => setActiveIndex(index)}
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => runItem(item)}
                          className={cn(
                            "flex min-h-11 w-full items-center gap-2.5 rounded-xl px-2.5 text-left text-sm font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                            active
                              ? "bg-accent text-foreground"
                              : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                          )}
                        >
                          <Icon className="size-4 shrink-0" aria-hidden="true" />
                          <span className="min-w-0 flex-1 truncate">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </section>
      </DialogContent>
    </Dialog>
  );
}
