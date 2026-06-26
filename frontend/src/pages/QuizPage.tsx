import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useSession } from "@/lib/auth-client";
import { useQueryClient } from "@tanstack/react-query";
import { Layout } from "@/components/Layout";
import {
  useStartQuiz,
  useQuizJobStatus,
  useCurrentQuiz,
  useLatestAttempt,
  useCanRetry,
  useSubmitQuiz,
  type SubmitResult,
  type QuestionPublic,
} from "@/hooks/useQuiz";
import { useSelectedTopics } from "@/hooks/useTopics";
import { useFailLinks, type LearningLink } from "@/hooks/useLinks";

export function QuizPage() {
  const { data: session, isPending: sessionPending } = useSession();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const startQuiz = useStartQuiz();
  const submitQuiz = useSubmitQuiz();

  const canRetryQ = useCanRetry();
  const latestAttemptQ = useLatestAttempt();
  const currentQuizQ = useCurrentQuiz();
  const selectedTopicsQ = useSelectedTopics();

  const [quizJobId, setQuizJobId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, string | number>>({});
  const [submitResult, setSubmitResult] = useState<SubmitResult | null>(null);
  const [countdown, setCountdown] = useState(0);

  const jobStatus = useQuizJobStatus(quizJobId);
  const failLinksQ = useFailLinks();

  useEffect(() => {
    if (!sessionPending && !session) navigate({ to: "/login" });
  }, [session, sessionPending, navigate]);

  // When job done, refetch current quiz; on failure, clear jobId so error shows
  useEffect(() => {
    if (jobStatus.data?.status === "done") {
      qc.invalidateQueries({ queryKey: ["quiz", "current"] });
      setQuizJobId(null);
    } else if (jobStatus.data?.status === "failed") {
      setQuizJobId(null);
    }
  }, [jobStatus.data?.status, qc]);

  // Countdown timer for wait period — only runs while actually waiting
  useEffect(() => {
    const retryAt = canRetryQ.data?.retryAt;
    if (!retryAt || canRetryQ.data?.canRetry) return;
    const id = setInterval(() => {
      const ms = Math.max(0, new Date(retryAt).getTime() - Date.now());
      setCountdown(ms);
      if (ms === 0) {
        clearInterval(id);
        canRetryQ.refetch();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [canRetryQ.data?.retryAt, canRetryQ.data?.canRetry]);

  const isLoading = sessionPending || canRetryQ.isLoading || latestAttemptQ.isLoading || currentQuizQ.isLoading;

  if (isLoading) {
    return (
      <Layout currentStep={6}>
        <div style={{ padding: "52px 32px", maxWidth: 680, margin: "0 auto" }}>
          <p style={mono}>Loading…</p>
        </div>
      </Layout>
    );
  }

  const canRetry = canRetryQ.data?.canRetry ?? true;
  const latestAttempt = latestAttemptQ.data?.attempt;
  const currentQuiz = currentQuizQ.data?.quiz;
  const selectedTopics = selectedTopicsQ.data?.topics ?? [];

  // ── Determine current view ────────────────────────────────────────────────

  // 1. Already passed
  if (latestAttempt?.passed) {
    return (
      <Layout currentStep={9}>
        <div style={{ maxWidth: 680, margin: "0 auto", padding: "52px 32px" }}>
          <p style={eyebrow}>Quiz passed</p>
          <h1 style={heading}>You passed! 🎉</h1>
          <ScoreBadge score={latestAttempt.score} passed={true} />
          <p style={{ ...subtext, marginTop: 20 }}>
            You scored {latestAttempt.score}% — your posts are ready to be written.
          </p>
          <button onClick={() => navigate({ to: "/posts" })} style={primaryBtn}>
            Continue to posts →
          </button>
        </div>
      </Layout>
    );
  }

  // 2. Failed and in wait period
  if (latestAttempt && !latestAttempt.passed && !canRetry) {
    const mm = String(Math.floor(countdown / 60000)).padStart(2, "0");
    const ss = String(Math.floor((countdown % 60000) / 1000)).padStart(2, "0");
    return (
      <Layout currentStep={6}>
        <div style={{ maxWidth: 680, margin: "0 auto", padding: "52px 32px" }}>
          <p style={eyebrow}>Step 6 of 11</p>
          <h1 style={heading}>Not quite — keep studying</h1>
          <ScoreBadge score={latestAttempt.score} passed={false} />
          <p style={{ ...subtext, marginTop: 20 }}>
            You scored {latestAttempt.score}% — need 80% to pass. Review the feedback below, then a new quiz unlocks after the wait.
          </p>
          <div style={waitBox}>
            <p style={{ fontFamily: "JetBrains Mono, monospace", fontSize: "2rem", color: "var(--c-ink)", letterSpacing: "0.05em" }}>
              {mm}:{ss}
            </p>
            <p style={{ fontSize: "0.8125rem", color: "var(--c-muted)", marginTop: 6 }}>
              New quiz available after wait period
            </p>
          </div>
          <FeedbackList answers={latestAttempt.answers} quiz={currentQuiz} />
          <LinksSection links={failLinksQ.data?.links} loading={failLinksQ.isLoading} />
        </div>
      </Layout>
    );
  }

  // 3. Just submitted this session
  if (submitResult) {
    return (
      <Layout currentStep={submitResult.passed ? 9 : 6}>
        <div style={{ maxWidth: 680, margin: "0 auto", padding: "52px 32px" }}>
          <p style={eyebrow}>Results</p>
          <h1 style={heading}>{submitResult.passed ? "You passed!" : "Not quite yet"}</h1>
          <ScoreBadge score={submitResult.score} passed={submitResult.passed} />
          <p style={{ ...subtext, marginTop: 20 }}>
            {submitResult.passed
              ? "You scored " + submitResult.score + "% — unlocking your posts now."
              : "You scored " + submitResult.score + "% — you need 80% to pass. Study the feedback and try again after the wait period."}
          </p>
          {submitResult.passed ? (
            <button onClick={() => navigate({ to: "/posts" })} style={primaryBtn}>
              Continue to posts →
            </button>
          ) : (
            <p style={{ fontSize: "0.875rem", color: "var(--c-muted)", fontFamily: "JetBrains Mono, monospace" }}>
              Waiting period has started. Check back after the countdown.
            </p>
          )}
          <FeedbackList answers={submitResult.answers} quiz={currentQuiz} />
          {!submitResult.passed && (
            <LinksSection links={failLinksQ.data?.links} loading={failLinksQ.isLoading} />
          )}
        </div>
      </Layout>
    );
  }

  // 4. Generating quiz
  if (quizJobId || jobStatus.data?.status === "running" || jobStatus.data?.status === "pending") {
    return (
      <Layout currentStep={6}>
        <div style={{ maxWidth: 680, margin: "0 auto", padding: "52px 32px" }}>
          <p style={eyebrow}>Step 6 of 11</p>
          <h1 style={heading}>Generating your quiz…</h1>
          <p style={subtext}>Creating 5 questions about your selected topics. This takes about 15–30 seconds.</p>
          <div style={waitBox}>
            <p style={{ fontFamily: "JetBrains Mono, monospace", fontSize: "0.875rem", color: "var(--c-muted)" }}>
              ⏳ Working on it…
            </p>
          </div>
          {jobStatus.data?.status === "failed" && (
            <p style={{ color: "var(--c-error, #c0392b)", fontSize: "0.875rem", marginTop: 12 }}>
              Generation failed: {jobStatus.data.error}
            </p>
          )}
        </div>
      </Layout>
    );
  }

  // 5. Quiz ready — show questions
  if (currentQuiz && (!latestAttempt || latestAttempt.quizId !== currentQuiz.id)) {
    const allAnswered = currentQuiz.questions.every((q) => {
      const a = answers[q.id];
      return a !== undefined && a !== "";
    });

    async function handleSubmit() {
      if (!currentQuiz) return;
      const payload = {
        quizId: currentQuiz.id,
        answers: Object.entries(answers).map(([questionId, answer]) => ({ questionId, answer })),
      };
      const result = await submitQuiz.mutateAsync(payload);
      setSubmitResult(result);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    return (
      <Layout currentStep={6}>
        <div style={{ maxWidth: 680, margin: "0 auto", padding: "52px 32px" }}>
          <p style={eyebrow}>Step 6 of 11</p>
          <h1 style={heading}>Quiz time</h1>
          <p style={subtext}>
            Answer all 5 questions. Score 80% or higher to unlock your posts.
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: 20, marginBottom: 32 }}>
            {currentQuiz.questions.map((q, i) => (
              <QuestionCard
                key={q.id}
                q={q}
                index={i}
                value={answers[q.id]}
                onChange={(val) => setAnswers((prev) => ({ ...prev, [q.id]: val }))}
              />
            ))}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <button
              onClick={handleSubmit}
              disabled={!allAnswered || submitQuiz.isPending}
              style={{ ...primaryBtn, opacity: !allAnswered ? 0.45 : 1, cursor: !allAnswered ? "not-allowed" : "pointer" }}
            >
              {submitQuiz.isPending ? "Grading…" : "Submit answers →"}
            </button>
            {!allAnswered && (
              <p style={{ fontSize: "0.8125rem", color: "var(--c-muted)" }}>Answer all questions first</p>
            )}
          </div>

          {submitQuiz.isError && (
            <p style={{ marginTop: 12, fontSize: "0.875rem", color: "var(--c-error, #c0392b)" }}>
              Submission failed. Please try again.
            </p>
          )}
        </div>
      </Layout>
    );
  }

  // 6. Default — generate quiz button
  async function handleGenerate() {
    const { jobId } = await startQuiz.mutateAsync();
    setQuizJobId(jobId);
    setAnswers({});
    setSubmitResult(null);
  }

  return (
    <Layout currentStep={6}>
      <div style={{ maxWidth: 680, margin: "0 auto", padding: "52px 32px" }}>
        <p style={eyebrow}>Step 6 of 11</p>
        <h1 style={heading}>Ready for your quiz?</h1>
        <p style={subtext}>
          You'll get 5 questions based on your selected topics. Score 80%+ to unlock your posts.
        </p>

        {selectedTopics.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 28 }}>
            {selectedTopics.map((t) => (
              <div key={t.id} style={topicChip}>
                <strong>{t.title}</strong> — {t.description}
              </div>
            ))}
          </div>
        )}

        <div style={{ display: "flex", gap: 12 }}>
          <button
            onClick={handleGenerate}
            disabled={startQuiz.isPending}
            style={primaryBtn}
          >
            {startQuiz.isPending ? "Starting…" : "Generate quiz →"}
          </button>
          <button onClick={() => navigate({ to: "/topics" })} style={secondaryBtn}>
            ← Change topics
          </button>
        </div>

        {startQuiz.isError && (
          <p style={{ marginTop: 12, fontSize: "0.875rem", color: "var(--c-error, #c0392b)" }}>
            Failed to start. Please try again.
          </p>
        )}
      </div>
    </Layout>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function ScoreBadge({ score, passed }: { score: number; passed: boolean }) {
  return (
    <div style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 10,
      backgroundColor: passed ? "var(--c-rust-bg)" : "#fef2f2",
      border: `2px solid ${passed ? "var(--c-rust)" : "#fca5a5"}`,
      borderRadius: 12,
      padding: "12px 20px",
      marginTop: 8,
    }}>
      <span style={{ fontSize: "2rem", fontWeight: 700, fontFamily: "JetBrains Mono, monospace", color: passed ? "var(--c-rust)" : "#dc2626" }}>
        {score}%
      </span>
      <span style={{ fontSize: "0.875rem", color: passed ? "var(--c-rust)" : "#dc2626" }}>
        {passed ? "PASSED" : "TRY AGAIN"}
      </span>
    </div>
  );
}

function QuestionCard({
  q,
  index,
  value,
  onChange,
}: {
  q: QuestionPublic;
  index: number;
  value: string | number | undefined;
  onChange: (val: string | number) => void;
}) {
  return (
    <div style={{ backgroundColor: "var(--c-surface)", border: "1.5px solid var(--c-border)", borderRadius: 10, padding: "20px 24px" }}>
      <p style={{ fontSize: "0.75rem", fontFamily: "JetBrains Mono, monospace", color: "var(--c-rust)", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.05em" }}>
        Question {index + 1} · {q.type === "multiple_choice" ? "Multiple choice" : "Short answer"}
      </p>
      <p style={{ fontSize: "0.9375rem", fontWeight: 600, color: "var(--c-ink)", marginBottom: 16, lineHeight: 1.5 }}>
        {q.question}
      </p>

      {q.type === "multiple_choice" && q.options ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {q.options.map((opt, i) => (
            <label key={i} style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "10px 14px",
              borderRadius: 8,
              border: `1.5px solid ${value === i ? "var(--c-rust)" : "var(--c-border)"}`,
              backgroundColor: value === i ? "var(--c-rust-bg)" : "transparent",
              cursor: "pointer",
              transition: "border-color 0.15s, background-color 0.15s",
            }}>
              <input
                type="radio"
                name={q.id}
                checked={value === i}
                onChange={() => onChange(i)}
                style={{ accentColor: "var(--c-rust)" }}
              />
              <span style={{ fontSize: "0.9rem", color: "var(--c-ink)" }}>{opt}</span>
            </label>
          ))}
        </div>
      ) : (
        <textarea
          value={String(value ?? "")}
          onChange={(e) => onChange(e.target.value)}
          placeholder="Write your answer in 1–2 sentences…"
          rows={3}
          style={{
            width: "100%",
            padding: "10px 14px",
            borderRadius: 8,
            border: "1.5px solid var(--c-border)",
            backgroundColor: "var(--c-bg2)",
            color: "var(--c-ink)",
            fontSize: "0.9rem",
            lineHeight: 1.6,
            resize: "vertical",
            fontFamily: "inherit",
            boxSizing: "border-box",
          }}
        />
      )}
    </div>
  );
}

function FeedbackList({
  answers,
  quiz,
}: {
  answers: Array<{ questionId: string; correct: boolean; feedback: string; answer: string | number }>;
  quiz: { questions: QuestionPublic[] } | null | undefined;
}) {
  if (!quiz || !answers.length) return null;

  return (
    <div style={{ marginTop: 32 }}>
      <p style={{ ...mono, marginBottom: 12 }}>ANSWER FEEDBACK</p>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {answers.map((a, i) => {
          const q = quiz.questions.find((qq) => qq.id === a.questionId);
          return (
            <div key={a.questionId} style={{
              padding: "14px 18px",
              borderRadius: 8,
              border: `1.5px solid ${a.correct ? "#86efac" : "#fca5a5"}`,
              backgroundColor: a.correct ? "#f0fdf4" : "#fef2f2",
            }}>
              <p style={{ fontSize: "0.8125rem", fontWeight: 600, color: a.correct ? "#15803d" : "#dc2626", marginBottom: 4 }}>
                Q{i + 1} {a.correct ? "✓ Correct" : "✗ Incorrect"}
              </p>
              {q && <p style={{ fontSize: "0.875rem", color: "var(--c-ink)", marginBottom: 6 }}>{q.question}</p>}
              <p style={{ fontSize: "0.8125rem", color: "var(--c-muted)" }}>{a.feedback}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function LinksSection({ links, loading }: { links?: LearningLink[]; loading: boolean }) {
  if (loading) {
    return (
      <div style={{ marginTop: 32 }}>
        <p style={{ ...mono, marginBottom: 12 }}>LEARNING RESOURCES</p>
        <p style={{ fontSize: "0.875rem", color: "var(--c-muted)" }}>Finding resources…</p>
      </div>
    );
  }
  if (!links || links.length === 0) return null;

  const byTopic = links.reduce<Record<string, LearningLink[]>>((acc, l) => {
    if (!acc[l.topicTitle]) acc[l.topicTitle] = [];
    acc[l.topicTitle].push(l);
    return acc;
  }, {});

  return (
    <div style={{ marginTop: 32 }}>
      <p style={{ ...mono, marginBottom: 16 }}>LEARNING RESOURCES</p>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        {Object.entries(byTopic).map(([topic, items]) => (
          <div key={topic}>
            <p style={{ fontSize: "0.8125rem", fontWeight: 600, color: "var(--c-rust)", marginBottom: 8 }}>
              {topic}
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {items.map((link) => (
                <a
                  key={link.url}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{
                    display: "block",
                    padding: "12px 16px",
                    backgroundColor: "var(--c-surface)",
                    border: "1.5px solid var(--c-border)",
                    borderRadius: 8,
                    textDecoration: "none",
                  }}
                >
                  <p style={{ fontSize: "0.875rem", fontWeight: 600, color: "var(--c-ink)", marginBottom: 4 }}>
                    {link.title}
                  </p>
                  <p style={{ fontSize: "0.8125rem", color: "var(--c-muted)", lineHeight: 1.5 }}>
                    {link.description}
                  </p>
                </a>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const eyebrow: React.CSSProperties = {
  fontFamily: "JetBrains Mono, monospace",
  fontSize: "0.75rem",
  color: "var(--c-rust)",
  letterSpacing: "0.06em",
  textTransform: "uppercase",
  marginBottom: 10,
};

const heading: React.CSSProperties = {
  fontFamily: "Playfair Display, Georgia, serif",
  fontSize: "2rem",
  fontWeight: 500,
  color: "var(--c-ink)",
  letterSpacing: "-0.02em",
  marginBottom: 10,
  lineHeight: 1.25,
};

const subtext: React.CSSProperties = {
  fontSize: "0.9375rem",
  color: "var(--c-muted)",
  lineHeight: 1.65,
  marginBottom: 28,
  maxWidth: 520,
};

const primaryBtn: React.CSSProperties = {
  backgroundColor: "var(--c-rust)",
  color: "#fff",
  border: "none",
  borderRadius: 8,
  padding: "11px 22px",
  fontSize: "0.9375rem",
  fontWeight: 600,
  cursor: "pointer",
};

const secondaryBtn: React.CSSProperties = {
  background: "none",
  border: "1.5px solid var(--c-border)",
  borderRadius: 7,
  padding: "8px 16px",
  fontSize: "0.875rem",
  color: "var(--c-ink)",
  cursor: "pointer",
};

const topicChip: React.CSSProperties = {
  backgroundColor: "var(--c-rust-bg)",
  border: "1.5px solid var(--c-rust)",
  borderRadius: 8,
  padding: "10px 16px",
  fontSize: "0.875rem",
  color: "var(--c-ink)",
  lineHeight: 1.5,
};

const waitBox: React.CSSProperties = {
  display: "inline-flex",
  flexDirection: "column",
  alignItems: "center",
  padding: "20px 32px",
  backgroundColor: "var(--c-bg2)",
  border: "1.5px solid var(--c-border)",
  borderRadius: 10,
  marginBottom: 24,
};

const mono: React.CSSProperties = {
  fontFamily: "JetBrains Mono, monospace",
  fontSize: "0.75rem",
  color: "var(--c-muted)",
  letterSpacing: "0.06em",
  textTransform: "uppercase" as const,
};
