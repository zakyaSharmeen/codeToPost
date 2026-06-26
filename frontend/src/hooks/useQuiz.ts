import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/axios";

export type QuestionPublic = {
  id: string;
  type: "multiple_choice" | "short_answer";
  question: string;
  options?: string[];
};

export type GradedAnswer = {
  questionId: string;
  type: string;
  answer: string | number;
  correct: boolean;
  feedback: string;
};

export type SubmitResult = {
  score: number;
  passed: boolean;
  answers: GradedAnswer[];
};

export type Attempt = {
  id: string;
  quizId: string;
  score: number;
  passed: boolean;
  failedAt: string | null;
  createdAt: string;
  answers: GradedAnswer[];
};

export function useStartQuiz() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post("/quiz/generate").then((r) => r.data as { jobId: string }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["quiz"] }),
  });
}

export function useQuizJobStatus(jobId: string | null) {
  return useQuery<{ status: string; error: string | null }>({
    queryKey: ["quiz", "job", jobId],
    queryFn: () => api.get(`/quiz/status/${jobId}`).then((r) => r.data),
    enabled: !!jobId,
    refetchInterval: (query) => {
      const s = query.state.data?.status;
      return s === "done" || s === "failed" ? false : 2000;
    },
  });
}

export function useCurrentQuiz() {
  return useQuery<{ quiz: { id: string; questions: QuestionPublic[]; createdAt: string } | null }>({
    queryKey: ["quiz", "current"],
    queryFn: () => api.get("/quiz/current").then((r) => r.data),
  });
}

export function useLatestAttempt() {
  return useQuery<{ attempt: Attempt | null }>({
    queryKey: ["quiz", "attempt", "latest"],
    queryFn: () => api.get("/quiz/attempt/latest").then((r) => r.data),
  });
}

export function useCanRetry() {
  return useQuery<{ canRetry: boolean; retryAt: string | null; remainingMs: number }>({
    queryKey: ["quiz", "can-retry"],
    queryFn: () => api.get("/quiz/can-retry").then((r) => r.data),
  });
}

export function useSubmitQuiz() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: { quizId: string; answers: Array<{ questionId: string; answer: string | number }> }) =>
      api.post("/quiz/submit", payload).then((r) => r.data as SubmitResult),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["quiz", "attempt"] });
      qc.invalidateQueries({ queryKey: ["quiz", "can-retry"] });
    },
  });
}
