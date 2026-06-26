import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/axios";

export type LearningLink = {
  topicTitle: string;
  title: string;
  url: string;
  description: string;
};

export function useFailLinks(enabled = true) {
  return useQuery<{ links: LearningLink[] }>({
    queryKey: ["links", "fail"],
    queryFn: () => api.get("/links/for-fail").then((r) => r.data),
    enabled,
    staleTime: 5 * 60 * 1000,
  });
}
