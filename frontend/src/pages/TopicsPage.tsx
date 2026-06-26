import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useSession } from "@/lib/auth-client";
import { Layout } from "@/components/Layout";
import { useLatestConcepts, type Concept } from "@/hooks/useConcepts";
import { useSelectTopics } from "@/hooks/useTopics";

export function TopicsPage() {
  const { data: session, isPending } = useSession();
  const { data: latest, isLoading } = useLatestConcepts();
  const selectTopics = useSelectTopics();
  const navigate = useNavigate();

  const [selected, setSelected] = useState<string[]>([]);

  useEffect(() => {
    if (!isPending && !session) navigate({ to: "/login" });
  }, [session, isPending, navigate]);

  function toggle(id: string) {
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return prev;
      return [...prev, id];
    });
  }

  async function handleContinue() {
    await selectTopics.mutateAsync(selected);
    navigate({ to: "/quiz" });
  }

  if (isPending || isLoading) {
    return (
      <Layout currentStep={4}>
        <div style={{ padding: "52px 32px", maxWidth: 680, margin: "0 auto" }}>
          <p style={mono}>Loading…</p>
        </div>
      </Layout>
    );
  }

  const conceptsList = latest?.concepts ?? [];

  return (
    <Layout currentStep={4}>
      <div style={{ maxWidth: 680, margin: "0 auto", padding: "52px 32px" }}>

        <p style={eyebrow}>Step 4 of 11</p>
        <h1 style={heading}>Pick your topics</h1>
        <p style={subtext}>
          The app found {conceptsList.length} concept{conceptsList.length !== 1 ? "s" : ""} in your recent commits.
          Pick <strong>1 or 2</strong> to write about — you'll take a short quiz on them next.
        </p>

        {conceptsList.length === 0 ? (
          <div style={card}>
            <p style={{ fontSize: "0.875rem", color: "var(--c-muted)" }}>
              No concepts found. Go back and re-scan your repos.
            </p>
            <button onClick={() => navigate({ to: "/" })} style={{ ...secondaryBtn, marginTop: 14 }}>
              ← Back to dashboard
            </button>
          </div>
        ) : (
          <>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 28 }}>
              {conceptsList.map((c: Concept, i: number) => {
                const isSelected = selected.includes(c.id);
                const isDisabled = !isSelected && selected.length >= 2;
                return (
                  <button
                    key={c.id}
                    onClick={() => toggle(c.id)}
                    disabled={isDisabled}
                    style={{
                      ...card,
                      textAlign: "left",
                      width: "100%",
                      cursor: isDisabled ? "not-allowed" : "pointer",
                      border: isSelected
                        ? "2px solid var(--c-rust)"
                        : "1.5px solid var(--c-border)",
                      backgroundColor: isSelected ? "var(--c-rust-bg)" : "var(--c-surface)",
                      opacity: isDisabled ? 0.45 : 1,
                      transition: "border-color 0.15s, background-color 0.15s",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "flex-start", gap: 14 }}>
                      <span style={{ ...badge, backgroundColor: isSelected ? "var(--c-rust)" : "var(--c-rust-bg)", color: isSelected ? "#fff" : "var(--c-rust)" }}>
                        {isSelected ? "✓" : i + 1}
                      </span>
                      <div>
                        <p style={{ fontSize: "0.9375rem", fontWeight: 600, color: "var(--c-ink)", marginBottom: 4 }}>
                          {c.title}
                        </p>
                        <p style={{ fontSize: "0.875rem", color: "var(--c-muted)", lineHeight: 1.6 }}>
                          {c.description}
                        </p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
              <button
                onClick={handleContinue}
                disabled={selected.length === 0 || selectTopics.isPending}
                style={{
                  ...primaryBtn,
                  opacity: selected.length === 0 ? 0.45 : 1,
                  cursor: selected.length === 0 ? "not-allowed" : "pointer",
                }}
              >
                {selectTopics.isPending ? "Saving…" : `Continue with ${selected.length} topic${selected.length !== 1 ? "s" : ""} →`}
              </button>
              {selected.length === 0 && (
                <p style={{ fontSize: "0.8125rem", color: "var(--c-muted)" }}>Select at least 1</p>
              )}
            </div>

            {selectTopics.isError && (
              <p style={{ marginTop: 12, fontSize: "0.875rem", color: "var(--c-error, #c0392b)" }}>
                Failed to save. Please try again.
              </p>
            )}
          </>
        )}
      </div>
    </Layout>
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

const card: React.CSSProperties = {
  backgroundColor: "var(--c-surface)",
  border: "1.5px solid var(--c-border)",
  borderRadius: 10,
  padding: "16px 20px",
};

const badge: React.CSSProperties = {
  minWidth: 28,
  height: 28,
  borderRadius: "50%",
  backgroundColor: "var(--c-rust-bg)",
  color: "var(--c-rust)",
  fontFamily: "JetBrains Mono, monospace",
  fontSize: "0.75rem",
  fontWeight: 600,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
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

const mono: React.CSSProperties = {
  fontFamily: "JetBrains Mono, monospace",
  fontSize: "0.8125rem",
  color: "var(--c-muted)",
};
