import { create } from "zustand";

export const SIDEBAR_COOKIE_NAME = "sidebar_state";
export const SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 7;

export function persistSidebarOpen(open: boolean) {
  if (typeof document === "undefined") return;
  document.cookie = `${SIDEBAR_COOKIE_NAME}=${open}; path=/; max-age=${SIDEBAR_COOKIE_MAX_AGE}; samesite=lax`;
}

type UIState = {
  sidebarOpen: boolean;
  sidebarInitialized: boolean;
  mobileSidebarOpen: boolean;
  hydrateSidebar: (open: boolean) => void;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  setMobileSidebarOpen: (open: boolean) => void;
  toggleMobileSidebar: () => void;
};

export const useUIStore = create<UIState>((set, get) => ({
  sidebarOpen: true,
  sidebarInitialized: false,
  mobileSidebarOpen: false,
  hydrateSidebar: (open) =>
    set({
      sidebarOpen: open,
      sidebarInitialized: true,
    }),
  setSidebarOpen: (open) => {
    persistSidebarOpen(open);
    set({
      sidebarOpen: open,
      sidebarInitialized: true,
    });
  },
  toggleSidebar: () => {
    const next = !get().sidebarOpen;
    persistSidebarOpen(next);
    set({
      sidebarOpen: next,
      sidebarInitialized: true,
    });
  },
  setMobileSidebarOpen: (open) => set({ mobileSidebarOpen: open }),
  toggleMobileSidebar: () => set((state) => ({ mobileSidebarOpen: !state.mobileSidebarOpen })),
}));
