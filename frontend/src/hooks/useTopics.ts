import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/axios";

export type Topic = {
  id: string;
  conceptId: string;
  title: string;
  description: string;
  createdAt: string;
};

export function useSelectedTopics() {
  return useQuery<{ topics: Topic[] }>({
    queryKey: ["topics", "selected"],
    queryFn: () => api.get("/topics/selected").then((r) => r.data),
  });
}

export function useSelectTopics() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (conceptIds: string[]) =>
      api.post("/topics/select", { conceptIds }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["topics"] }),
  });
}
