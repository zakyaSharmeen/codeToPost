import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/axios";

export type Concept = {
  id: string;
  title: string;
  description: string;
  createdAt: string;
};

export type JobStatus = "pending" | "running" | "done" | "failed";

type StatusResponse = {
  status: JobStatus;
  error: string | null;
  concepts: Concept[] | null;
};

type LatestResponse = {
  job: { id: string; status: JobStatus; error: string | null } | null;
  concepts: Concept[] | null;
};

export function useStartConcepts() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const res = await api.post<{ jobId: string }>("/concepts/start");
      return res.data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["concepts-latest"] });
    },
  });
}

export function useConceptsStatus(jobId: string | null) {
  return useQuery({
    queryKey: ["concepts-status", jobId],
    queryFn: async () => {
      const res = await api.get<StatusResponse>(`/concepts/status/${jobId}`);
      return res.data;
    },
    enabled: !!jobId,
    refetchInterval: (query) => {
      const s = query.state.data?.status;
      if (s === "done" || s === "failed") return false;
      return 2000;
    },
  });
}

export function useLatestConcepts(enabled = true) {
  return useQuery({
    queryKey: ["concepts-latest"],
    queryFn: async () => {
      const res = await api.get<LatestResponse>("/concepts/latest");
      return res.data;
    },
    enabled,
  });
}
