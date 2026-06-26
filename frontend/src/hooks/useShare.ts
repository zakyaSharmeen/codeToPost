import { useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/axios";

export function useSharePost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (postId: string) =>
      api.post<{ success: boolean; sharedAt: string }>(`/share/${postId}`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["posts"] });
    },
  });
}

export function useLinkedinAuthUrl() {
  return useMutation({
    mutationFn: (postId: string) =>
      api.get<{ url: string }>(`/share/linkedin/auth-url?postId=${postId}`).then((r) => r.data),
  });
}
