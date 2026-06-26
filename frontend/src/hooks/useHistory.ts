import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/axios";

export interface HistoryAttempt {
  id: string;
  quizId: string;
  score: number;
  passed: boolean;
  failedAt: string | null;
  createdAt: string;
  answers: Array<{
    questionId: string;
    type: string;
    answer: string | number;
    correct: boolean;
    feedback: string;
  }>;
}

export interface HistoryPost {
  id: string;
  blogTitle: string;
  blogSlug: string;
  blogContent: string;
  linkedinContent: string;
  twitterContent: string;
  shared: boolean;
  sharedAt: string | null;
  createdAt: string;
}

export interface HistoryTopic {
  id: string;
  title: string;
  description: string;
  createdAt: string;
}

export interface History {
  quizAttempts: HistoryAttempt[];
  posts: HistoryPost[];
  topics: HistoryTopic[];
}

export function useHistory() {
  return useQuery<History>({
    queryKey: ["history"],
    queryFn: () => api.get("/history").then((r) => r.data),
  });
}
