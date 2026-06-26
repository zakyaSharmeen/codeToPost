import { useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useSession } from "@/lib/auth-client";
import { Layout } from "@/components/Layout";
import { useHistory, type HistoryAttempt, type HistoryPost } from "@/hooks/useHistory";

export function HistoryPage() {
  const { data: session, isPending } = useSession();
  const navigate = useNavigate();
  const { data, isLoading } = useHistory();

  useEffect(() => {
    if (!isPending && !session) navigate({ to: "/login" });
  }, [session, isPending, navigate]);

  if (isPending || isLoading) {
    return (
      <Layout currentStep={11}>
        <div style={{ padding: "52px 32px", maxWidth: 780, margin: "0 auto" }}>
          <p style={mono}>Loading…</p>
        </div>
      </Layout>
    );
  }

  const attempts = data?.quizAttempts ?? [];
  const posts = data?.posts ?? [];
  const topics = data?.topics ?? [];
  const isEmpty = attempts.length === 0 && posts.length === 0;

  return (
    <Layout currentStep={11}>
      <div style={{ maxWidth: 780, margin: "0 auto", padding: "52px 32px" }}>

        <p style={eyebrow}>Step 11 of 11</p>
        <h1 style={heading}>History</h1>
        <p style={subtext}>
          Every quiz you attempted, every post you wrote, all in one place.
        </p>

        {isEmpty && (
          <div style={card}>
            <p style={{ fontSize: "0.875rem", color: "var(--c-muted)" }}>
              Nothing here yet. Complete the full flow to see your history.
            </p>
            <button onClick={() => navigate({ to: "/" })} style={{ ...secondaryBtn, marginTop: 14 }}>
              ← Back to dashboard
            </button>
          </div>
        )}

        {/* Current topics */}
        {topics.length > 0 && (
          <section style={{ marginBottom: 44 }}>
            <p style={sectionLabel}>Current topics</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {topics.map((t) => (
                <div key={t.id} style={chip}>
                  <p style={{ fontSize: "0.9375rem", fontWeight: 600, color: "var(--c-ink)", marginBottom: 2 }}>
                    {t.title}
                  </p>
                  <p style={{ fontSize: "0.875rem", color: "var(--c-muted)" }}>{t.description}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Quiz attempts */}
        {attempts.length > 0 && (
          <section style={{ marginBottom: 44 }}>
            <p style={sectionLabel}>Quiz attempts ({attempts.length})</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {attempts.map((attempt, i) => (
                <AttemptCard key={attempt.id} attempt={attempt} index={attempts.length - i} />
              ))}
            </div>
          </section>
        )}

        {/* Posts */}
        {posts.length > 0 && (
          <section style={{ marginBottom: 44 }}>
            <p style={sectionLabel}>Posts written ({posts.length})</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
              {posts.map((post) => (
                <PostCard key={post.id} post={post} />
              ))}
            </div>
          </section>
        )}
      </div>
    </Layout>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function AttemptCard({ attempt, index }: { attempt: HistoryAttempt; index: number }) {
  const date = new Date(attempt.createdAt).toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit",
  });

  return (
    <div style={{ ...card, borderColor: attempt.passed ? "var(--c-pass, #22c55e)" : "var(--c-border)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{
            fontSize: "0.75rem",
            fontFamily: "JetBrains Mono, monospace",
            color: "var(--c-muted)",
          }}>
            Attempt #{index}
          </span>
          <span style={{
            fontSize: "0.75rem",
            fontWeight: 600,
            padding: "2px 8px",
            borderRadius: 99,
            backgroundColor: attempt.passed ? "var(--c-pass-bg, #f0fdf4)" : "#fef2f2",
            color: attempt.passed ? "var(--c-pass, #16a34a)" : "#dc2626",
          }}>
            {attempt.passed ? "PASSED" : "FAILED"}
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span style={{
            fontFamily: "JetBrains Mono, monospace",
            fontSize: "1.25rem",
            fontWeight: 700,
            color: attempt.passed ? "var(--c-pass, #16a34a)" : "#dc2626",
          }}>
            {attempt.score}%
          </span>
          <span style={{ fontSize: "0.8125rem", color: "var(--c-muted)" }}>{date}</span>
        </div>
      </div>

      {attempt.answers.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {attempt.answers.map((a, i) => (
            <div key={a.questionId} style={{
              padding: "10px 14px",
              borderRadius: 7,
              backgroundColor: a.correct ? "var(--c-pass-bg, #f0fdf4)" : "#fef2f2",
              border: `1px solid ${a.correct ? "var(--c-pass, #86efac)" : "#fca5a5"}`,
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 3 }}>
                <span style={{ fontSize: "0.75rem", fontWeight: 600, color: a.correct ? "var(--c-pass, #16a34a)" : "#dc2626" }}>
                  Q{i + 1} {a.correct ? "✓" : "✗"}
                </span>
                <span style={{ fontSize: "0.75rem", color: "var(--c-muted)", fontFamily: "JetBrains Mono, monospace" }}>
                  {a.type === "multiple_choice" ? "Multiple choice" : "Short answer"}
                </span>
              </div>
              <p style={{ fontSize: "0.8125rem", color: "var(--c-muted)", lineHeight: 1.5 }}>{a.feedback}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function PostCard({ post }: { post: HistoryPost }) {
  const createdDate = new Date(post.createdAt).toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric",
  });
  const sharedDate = post.sharedAt
    ? new Date(post.sharedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
    : null;

  return (
    <div style={{ ...card, borderColor: post.shared ? "var(--c-rust)" : "var(--c-border)" }}>
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 12, gap: 16 }}>
        <div>
          <p style={{ fontSize: "0.9375rem", fontWeight: 600, color: "var(--c-ink)", marginBottom: 3 }}>
            {post.blogTitle}
          </p>
          <p style={{ fontFamily: "JetBrains Mono, monospace", fontSize: "0.75rem", color: "var(--c-muted)" }}>
            /{post.blogSlug}
          </p>
        </div>
        <span style={{
          fontSize: "0.75rem",
          fontWeight: 600,
          padding: "2px 8px",
          borderRadius: 99,
          whiteSpace: "nowrap",
          backgroundColor: post.shared ? "var(--c-rust-bg)" : "var(--c-bg2)",
          color: post.shared ? "var(--c-rust)" : "var(--c-muted)",
          border: `1px solid ${post.shared ? "var(--c-rust)" : "var(--c-border)"}`,
        }}>
          {post.shared ? `Shared ${sharedDate}` : "Not shared"}
        </span>
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        <PostSection label="LinkedIn" content={post.linkedinContent} />
        <PostSection label="Twitter" content={post.twitterContent} />
      </div>

      <p style={{ fontSize: "0.75rem", color: "var(--c-muted)", marginTop: 12, fontFamily: "JetBrains Mono, monospace" }}>
        Generated {createdDate}
      </p>
    </div>
  );
}

function PostSection({ label, content }: { label: string; content: string }) {
  return (
    <div style={{
      padding: "10px 14px",
      borderRadius: 7,
      backgroundColor: "var(--c-bg2)",
      border: "1px solid var(--c-border)",
    }}>
      <p style={{ fontSize: "0.6875rem", fontWeight: 600, color: "var(--c-rust)", fontFamily: "JetBrains Mono, monospace", marginBottom: 5, textTransform: "uppercase", letterSpacing: "0.06em" }}>
        {label}
      </p>
      <p style={{ fontSize: "0.875rem", color: "var(--c-ink)", lineHeight: 1.55 }}>
        {content.length > 200 ? content.slice(0, 200) + "…" : content}
      </p>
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
  marginBottom: 36,
  maxWidth: 520,
};

const sectionLabel: React.CSSProperties = {
  fontFamily: "JetBrains Mono, monospace",
  fontSize: "0.75rem",
  color: "var(--c-muted)",
  letterSpacing: "0.06em",
  textTransform: "uppercase",
  marginBottom: 12,
};

const card: React.CSSProperties = {
  backgroundColor: "var(--c-surface)",
  border: "1.5px solid var(--c-border)",
  borderRadius: 10,
  padding: "18px 22px",
};

const chip: React.CSSProperties = {
  backgroundColor: "var(--c-rust-bg)",
  border: "1.5px solid var(--c-rust)",
  borderRadius: 8,
  padding: "10px 16px",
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

const mono: React.CSSProperties = {
  fontFamily: "JetBrains Mono, monospace",
  fontSize: "0.8125rem",
  color: "var(--c-muted)",
};
