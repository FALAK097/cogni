import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate, useRouter } from "@tanstack/react-router";

import { api, requireData } from "@/lib/api/client";
import { authClient } from "@/lib/auth/client";
import { queryKeys } from "@/lib/query-keys";

type AuthMeResponse = {
  session?: {
    user?: {
      id: string;
      name: string;
      email: string;
      image?: string | null;
    };
    activeWorkspaceId?: string;
  };
};

export function useAuthMe() {
  return useQuery({
    queryKey: queryKeys.auth.me(),
    queryFn: async () => {
      const { data, error } = await api.GET<AuthMeResponse>("/api/auth/me");
      return requireData(data, error, "Failed to load session");
    },
  });
}

export function useActiveWorkspaceId() {
  const { data } = useAuthMe();
  return data?.session?.activeWorkspaceId ?? null;
}

export function useWorkspaces() {
  return useQuery({
    queryKey: queryKeys.workspaces.list(),
    queryFn: async () => {
      const { data, error } = await api.GET<{ workspaces: Array<{ id: string; name: string }> }>(
        "/api/workspaces",
      );
      return requireData(data, error, "Failed to load workspaces");
    },
  });
}

export function useSwitchWorkspace() {
  const queryClient = useQueryClient();
  const router = useRouter();

  return useMutation({
    mutationFn: async (workspaceId: string) => {
      const { data, error } = await api.POST<{ ok: boolean }>(
        "/api/workspaces/{workspace_id}/switch",
        {
          params: { path: { workspace_id: workspaceId } },
          body: { workspaceId },
        },
      );
      return requireData(data, error, "Failed to switch workspace");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries();
      void router.invalidate();
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  return useMutation({
    mutationFn: async () => {
      await authClient.signOut();
      return { ok: true };
    },
    onSuccess: () => {
      queryClient.clear();
      void navigate({ to: "/" });
    },
  });
}
