import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/axios";

export interface Repo {
  id: string;
  repoName: string;
  repoFullName: string;
  repoOwner: string;
  selected: boolean;
}

export interface GithubStatus {
  connected: boolean;
  repos: Repo[];
  installationId: string | null;
}

export function useGithubStatus() {
  return useQuery<GithubStatus>({
    queryKey: ["github", "status"],
    queryFn: () => api.get("/github/status").then((r) => r.data),
  });
}

export function useGithubRepos() {
  return useQuery<Repo[]>({
    queryKey: ["github", "repos"],
    queryFn: () => api.get("/github/repos").then((r) => r.data),
  });
}

export function useConnectUrl() {
  return useMutation({
    mutationFn: () => api.get<{ url: string }>("/github/connect-url").then((r) => r.data.url),
    onSuccess: (url) => {
      window.location.href = url;
    },
    onError: (err) => {
      console.error("[connect-url]", err);
    },
  });
}

export function useSelectRepos() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (repoIds: string[]) =>
      api.post<Repo[]>("/github/repos/select", { repoIds }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["github"] });
    },
  });
}

export function useSyncRepos() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post("/github/sync-repos").then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["github"] });
    },
  });
}
