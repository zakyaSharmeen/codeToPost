import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/axios";

export type Post = {
  id: string;
  blogTitle: string;
  blogSlug: string;
  blogContent: string;
  linkedinContent: string;
  twitterContent: string;
  shared: boolean;
  sharedAt: string | null;
  createdAt: string;
};

type LatestResponse = {
  post: Post | null;
  job: { id: string; status: string; error: string | null } | null;
};

export function useStartPosts() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<{ jobId: string }>("/posts/generate").then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["posts", "latest"] }),
  });
}

export function usePostsJobStatus(jobId: string | null) {
  return useQuery<{ status: string; error: string | null }>({
    queryKey: ["posts", "job", jobId],
    queryFn: () => api.get(`/posts/status/${jobId}`).then((r) => r.data),
    enabled: !!jobId,
    refetchInterval: (query) => {
      const s = query.state.data?.status;
      return s === "done" || s === "failed" ? false : 2000;
    },
  });
}

export function useLatestPost() {
  return useQuery<LatestResponse>({
    queryKey: ["posts", "latest"],
    queryFn: () => api.get("/posts/latest").then((r) => r.data),
  });
}

export function useUpdatePost() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...fields }: Partial<Post> & { id: string }) =>
      api.patch(`/posts/${id}`, fields).then((r) => r.data as { post: Post }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["posts", "latest"] }),
  });
}
