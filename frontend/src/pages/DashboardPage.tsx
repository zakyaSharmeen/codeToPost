import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useSession } from "@/lib/auth-client";
import { Layout } from "@/components/Layout";
import { useGithubStatus } from "@/hooks/useGithub";
import {
  useStartConcepts,
  useConceptsStatus,
  useLatestConcepts,
} from "@/hooks/useConcepts";

export function DashboardPage() {
  const { data: session, isPending } = useSession();
  const { data: github } = useGithubStatus();
  const { data: latest } = useLatestConcepts(!!session);
  const startMutation = useStartConcepts();
  const navigate = useNavigate();

  // jobId for the current session — used for polling
  const [activeJobId, setActiveJobId] = useState<string | null>(null);

  // If there's an in-progress job from a previous session, resume polling
  useEffect(() => {
    if (
      latest?.job &&
      (latest.job.status === "pending" || latest.job.status === "running")
    ) {
      setActiveJobId(latest.job.id);
    }
  }, [latest]);

  const { data: statusData } = useConceptsStatus(activeJobId);

  // Auto-navigate when the current scan finishes
  useEffect(() => {
    if (activeJobId && statusData?.status === "done") {
      navigate({ to: "/topics" });
    }
  }, [activeJobId, statusData?.status, navigate]);

  useEffect(() => {
    if (!isPending && !session) navigate({ to: "/login" });
  }, [session, isPending, navigate]);

  if (isPending) {
    return (
      <div style={centered}>
        <span style={monoMuted}>Loading…</span>
      </div>
    );
  }

  const githubConnected = github?.connected ?? false;
  const reposSelected = github?.repos?.some((r) => r.selected) ?? false;
  const githubReady = githubConnected && reposSelected;

  const latestJobStatus = statusData?.status ?? latest?.job?.status;
  const isScanning = latestJobStatus === "pending" || latestJobStatus === "running";
  const isDone = latestJobStatus === "done";
  const isFailed = latestJobStatus === "failed";
  const conceptCount = latest?.concepts?.length ?? 0;

  async function handleStart() {
    const { jobId } = await startMutation.mutateAsync();
    setActiveJobId(jobId);
  }

  // ── Step 3 content ──────────────────────────────────────────────────────────
  function renderScanSection() {
    if (isScanning) {
      return (
        <div style={card}>
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            <Spinner />
            <div>
              <p style={{ fontSize: "0.9375rem", fontWeight: 600, color: "var(--c-ink)", marginBottom: 3 }}>
                Reading your commits…
              </p>
              <p style={{ fontSize: "0.875rem", color: "var(--c-muted)" }}>
                The AI is scanning your recent commits and finding concepts. This takes about 15–30 seconds.
              </p>
            </div>
          </div>
        </div>
      );
    }

    if (isDone) {
      return (
        <div style={{ ...card, borderColor: "var(--c-pass)" }}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: 14 }}>
            <CheckIcon />
            <div>
              <p style={{ fontSize: "0.9375rem", fontWeight: 600, color: "var(--c-ink)", marginBottom: 3 }}>
                Found {conceptCount} concept{conceptCount !== 1 ? "s" : ""}
              </p>
              <p style={{ fontSize: "0.875rem", color: "var(--c-muted)", marginBottom: 14 }}>
                Your recent commits have been analysed. Continue to see what was found.
              </p>
              <button onClick={() => navigate({ to: "/topics" })} style={primaryBtn}>
                See concepts →
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (isFailed) {
      return (
        <div style={{ ...card, borderColor: "var(--c-fail)" }}>
          <p style={{ fontSize: "0.875rem", fontWeight: 600, color: "var(--c-fail)", marginBottom: 6 }}>
            Scan failed
          </p>
          <p style={{ fontSize: "0.875rem", color: "var(--c-muted)", marginBottom: 14 }}>
            {statusData?.error ?? latest?.job?.error ?? "Something went wrong. Try again."}
          </p>
          <button
            onClick={handleStart}
            disabled={startMutation.isPending}
            style={primaryBtn}
          >
            {startMutation.isPending ? "Starting…" : "Try again"}
          </button>
        </div>
      );
    }

    // No job yet — show Start button
    const selectedRepos = github?.repos?.filter((r) => r.selected) ?? [];
    return (
      <div style={card}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 16 }}>
          <div style={iconBox}>
            <ScanIcon />
          </div>
          <div style={{ flex: 1 }}>
            <p style={{ fontSize: "0.9375rem", fontWeight: 600, color: "var(--c-ink)", marginBottom: 6 }}>
              Scan your commits
            </p>
            <p style={{ fontSize: "0.875rem", color: "var(--c-muted)", lineHeight: 1.6, marginBottom: 12 }}>
              The app reads your recent commits, skips noise (formatting, version bumps), and finds 3–5 concepts worth writing about.
            </p>

            {/* Show selected repos + change link */}
            {selectedRepos.length > 0 && (
              <div style={{ marginBottom: 16, padding: "10px 14px", backgroundColor: "var(--c-bg2, var(--c-bg))", borderRadius: 7, border: "1px solid var(--c-border)" }}>
                <p style={{ fontSize: "0.75rem", fontFamily: "JetBrains Mono, monospace", color: "var(--c-muted)", marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  Scanning from
                </p>
                {selectedRepos.map((r) => (
                  <p key={r.id} style={{ fontSize: "0.875rem", color: "var(--c-ink)", marginBottom: 2 }}>
                    {r.repoFullName}
                  </p>
                ))}
                <button
                  onClick={() => navigate({ to: "/github" })}
                  style={{ marginTop: 8, background: "none", border: "none", padding: 0, fontSize: "0.8125rem", color: "var(--c-rust)", cursor: "pointer", textDecoration: "underline" }}
                >
                  Change repos
                </button>
              </div>
            )}

            <button
              onClick={handleStart}
              disabled={startMutation.isPending}
              style={primaryBtn}
            >
              {startMutation.isPending ? "Starting…" : "Start scan"}
            </button>
            {startMutation.isError && (
              <p style={{ marginTop: 10, fontSize: "0.8125rem", color: "var(--c-fail)" }}>
                {(startMutation.error as Error)?.message ?? "Failed to start. Try again."}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <Layout currentStep={githubReady ? 3 : 2}>
      <div style={{ maxWidth: 680, margin: "0 auto", padding: "52px 32px" }}>

        <p style={eyebrow}>
          {githubReady ? "Step 3 of 11" : "Step 2 of 11"}
        </p>

        <h1 style={heading}>
          Welcome, {session?.user?.name?.split(" ")[0]}.
        </h1>

        <p style={subtext}>
          {githubReady
            ? "GitHub is connected. Click below to scan your recent commits."
            : "Connect your GitHub to get started. The app reads your recent commits and finds what's worth writing about."}
        </p>

        {/* GitHub not connected */}
        {!githubConnected && (
          <div style={card}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 16 }}>
              <div style={iconBox}><GitHubIcon size={20} color="var(--c-rust)" /></div>
              <div>
                <p style={{ fontSize: "0.875rem", fontWeight: 600, color: "var(--c-ink)", marginBottom: 4 }}>
                  Connect your GitHub
                </p>
                <p style={{ fontSize: "0.875rem", color: "var(--c-muted)", lineHeight: 1.55, marginBottom: 18 }}>
                  Authorize read-only access so the app can scan your recent commits. It will never write to your repos.
                </p>
                <button onClick={() => navigate({ to: "/github" })} style={primaryBtn}>
                  <GitHubIcon size={15} color="var(--c-bg)" />
                  Connect GitHub
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Connected but no repos selected */}
        {githubConnected && !reposSelected && (
          <div style={card}>
            <p style={{ fontSize: "0.9375rem", fontWeight: 600, color: "var(--c-ink)", marginBottom: 6 }}>
              Pick repos to scan
            </p>
            <p style={{ fontSize: "0.875rem", color: "var(--c-muted)", marginBottom: 16 }}>
              GitHub is connected but no repos are selected yet.
            </p>
            <button onClick={() => navigate({ to: "/github" })} style={primaryBtn}>
              Pick repos →
            </button>
          </div>
        )}

        {/* GitHub ready — show scan section */}
        {githubReady && renderScanSection()}

      </div>
    </Layout>
  );
}

// ── Icons & components ────────────────────────────────────────────────────────

function Spinner() {
  return (
    <div style={{
      width: 36,
      height: 36,
      borderRadius: "50%",
      border: "2.5px solid var(--c-border)",
      borderTopColor: "var(--c-rust)",
      animation: "spin 0.8s linear infinite",
      flexShrink: 0,
    }} />
  );
}

function CheckIcon() {
  return (
    <div style={{
      width: 36,
      height: 36,
      borderRadius: "50%",
      backgroundColor: "var(--c-pass-bg)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      flexShrink: 0,
    }}>
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
        <path d="M3 8L6.5 11.5L13 5" stroke="var(--c-pass)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

function ScanIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--c-rust)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="16 18 22 12 16 6" />
      <polyline points="8 6 2 12 8 18" />
    </svg>
  );
}

function GitHubIcon({ size = 18, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
    </svg>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const centered: React.CSSProperties = {
  minHeight: "100vh",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  backgroundColor: "var(--c-bg)",
};

const monoMuted: React.CSSProperties = {
  fontFamily: "JetBrains Mono, monospace",
  fontSize: "0.8125rem",
  color: "var(--c-muted)",
};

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
  marginBottom: 36,
  lineHeight: 1.65,
  maxWidth: 500,
};

const card: React.CSSProperties = {
  backgroundColor: "var(--c-surface)",
  borderWidth: "1.5px",
  borderStyle: "solid",
  borderColor: "var(--c-border)",
  borderRadius: 12,
  padding: "24px 28px",
};

const iconBox: React.CSSProperties = {
  width: 40,
  height: 40,
  backgroundColor: "var(--c-rust-bg)",
  borderRadius: 8,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  flexShrink: 0,
};

const primaryBtn: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 8,
  backgroundColor: "var(--c-ink)",
  color: "var(--c-bg)",
  border: "none",
  borderRadius: 7,
  padding: "9px 18px",
  fontSize: "0.875rem",
  fontWeight: 500,
  cursor: "pointer",
};
