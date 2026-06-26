import { useState, useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useSession } from "@/lib/auth-client";
import { Layout } from "@/components/Layout";
import { useGithubStatus, useConnectUrl, useSelectRepos, useSyncRepos } from "@/hooks/useGithub";
import type { Repo } from "@/hooks/useGithub";

export function GitHubConnectPage() {
  const { data: session, isPending: sessionLoading } = useSession();
  const navigate = useNavigate();

  // Read callback params from URL
  const params = new URLSearchParams(window.location.search);
  const justConnected = params.get("connected") === "true";
  const connectError = params.get("error");

  const { data: status, isLoading: statusLoading, refetch } = useGithubStatus();
  const connectMutation = useConnectUrl();
  const selectMutation = useSelectRepos();
  const syncMutation = useSyncRepos();

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // Pre-fill already-selected repos
  useEffect(() => {
    if (status?.repos) {
      setSelectedIds(new Set(status.repos.filter((r) => r.selected).map((r) => r.id)));
    }
  }, [status]);

  // Refresh status after GitHub redirect
  useEffect(() => {
    if (justConnected) refetch();
  }, [justConnected, refetch]);

  useEffect(() => {
    if (!sessionLoading && !session) navigate({ to: "/login" });
  }, [session, sessionLoading, navigate]);

  function toggleRepo(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  async function handleSaveSelection() {
    await selectMutation.mutateAsync([...selectedIds]);
  }

  const isLoading = sessionLoading || statusLoading;
  const repos: Repo[] = status?.repos ?? [];
  const connected = status?.connected ?? false;
  const hasSelection = selectedIds.size > 0;
  const selectionSaved = repos.some((r) => r.selected);

  if (isLoading) {
    return (
      <Layout currentStep={2}>
        <div style={{ padding: "52px 32px", maxWidth: 680, margin: "0 auto" }}>
          <p style={{ fontFamily: "JetBrains Mono, monospace", fontSize: "0.8125rem", color: "var(--c-muted)" }}>
            Loading…
          </p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout currentStep={connected && selectionSaved ? 3 : 2}>
      <div style={{ maxWidth: 680, margin: "0 auto", padding: "52px 32px" }}>

        {/* Step eyebrow */}
        <p style={eyebrow}>
          {connected ? "Step 2 — 3 of 11" : "Step 2 of 11"}
        </p>

        <h1 style={heading}>
          {connected ? "Pick your repos" : "Connect GitHub"}
        </h1>

        <p style={subtext}>
          {connected
            ? "Select up to 3 repos. The app will scan recent commits from each one."
            : "Install the GitHub App on your account. It requests read-only access — it can never write to your repos."}
        </p>

        {/* Error from callback */}
        {connectError && (
          <div style={{ ...alertBox, backgroundColor: "var(--c-fail-bg)", borderColor: "var(--c-fail)" }}>
            <p style={{ fontSize: "0.875rem", color: "var(--c-fail)" }}>
              GitHub connection failed: {connectError.replace(/_/g, " ")}. Please try again.
            </p>
          </div>
        )}

        {/* Just connected banner */}
        {justConnected && connected && (
          <div style={{ ...alertBox, backgroundColor: "var(--c-pass-bg)", borderColor: "var(--c-pass)" }}>
            <p style={{ fontSize: "0.875rem", color: "var(--c-pass)" }}>
              GitHub connected. Now pick which repos to use.
            </p>
          </div>
        )}

        {/* NOT connected — show connect button */}
        {!connected && (
          <div style={card}>
            <div style={{ display: "flex", alignItems: "flex-start", gap: 16 }}>
              <div style={iconBox}>
                <GitHubIcon size={20} color="var(--c-rust)" />
              </div>
              <div>
                <p style={{ fontSize: "0.9375rem", fontWeight: 600, color: "var(--c-ink)", marginBottom: 6 }}>
                  Install the GitHub App
                </p>
                <p style={{ fontSize: "0.875rem", color: "var(--c-muted)", lineHeight: 1.6, marginBottom: 18 }}>
                  You'll be asked which repos to grant access to. Choose only the ones you want to write about.
                </p>
                <button
                  onClick={() => connectMutation.mutate()}
                  disabled={connectMutation.isPending}
                  style={primaryButton}
                >
                  <GitHubIcon size={15} color="#fff" />
                  {connectMutation.isPending ? "Redirecting…" : "Connect GitHub"}
                </button>

                {connectMutation.isError && (
                  <p style={{ marginTop: 10, fontSize: "0.8125rem", color: "var(--c-fail)" }}>
                    {(connectMutation.error as Error)?.message ?? "Failed to get connect URL. Check the console."}
                  </p>
                )}
              </div>
            </div>

            <div style={{ marginTop: 20, paddingTop: 16, borderTop: "1px solid var(--c-border)" }}>
              <p style={{ fontSize: "0.8125rem", color: "var(--c-muted)", lineHeight: 1.6 }}>
                <strong style={{ color: "var(--c-ink2)" }}>Before clicking:</strong> make sure your GitHub App's{" "}
                <em>Setup URL</em> is set to{" "}
                <code style={inlineCode}>http://localhost:5173/api/github/callback</code>{" "}
                in your GitHub App settings.
              </p>
            </div>
          </div>
        )}

        {/* Connected — show repo list */}
        {connected && repos.length > 0 && (
          <div>
            {/* Toolbar: sync + add more + use repos */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
              <p style={{ fontSize: "0.8125rem", color: "var(--c-muted)" }}>
                {repos.length} repo{repos.length !== 1 ? "s" : ""} available
              </p>
              <div style={{ display: "flex", gap: 10 }}>
                <button
                  onClick={() => syncMutation.mutate()}
                  disabled={syncMutation.isPending}
                  style={secondaryButton}
                >
                  {syncMutation.isPending ? "Syncing…" : "↻ Refresh"}
                </button>
                {status?.installationId && (
                  <a
                    href={`https://github.com/settings/installations/${status.installationId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ ...secondaryButton, textDecoration: "none", display: "inline-flex", alignItems: "center" }}
                  >
                    + Add repos on GitHub
                  </a>
                )}
                <button
                  onClick={handleSaveSelection}
                  disabled={!hasSelection || selectMutation.isPending}
                  style={{
                    ...primaryButton,
                    opacity: !hasSelection ? 0.4 : 1,
                    cursor: !hasSelection ? "not-allowed" : "pointer",
                  }}
                >
                  {selectMutation.isPending ? "Saving…" : `Use ${selectedIds.size} repo${selectedIds.size !== 1 ? "s" : ""}`}
                </button>
                {selectionSaved && (
                  <button
                    onClick={() => navigate({ to: "/" })}
                    style={secondaryButton}
                  >
                    Continue →
                  </button>
                )}
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 20 }}>
              {repos.map((repo) => (
                <label
                  key={repo.id}
                  style={{
                    ...card,
                    display: "flex",
                    alignItems: "center",
                    gap: 14,
                    cursor: "pointer",
                    borderColor: selectedIds.has(repo.id) ? "var(--c-rust)" : "var(--c-border)",
                    backgroundColor: selectedIds.has(repo.id) ? "var(--c-rust-bg)" : "var(--c-surface)",
                    transition: "border-color 0.15s, background-color 0.15s",
                    padding: "14px 18px",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.has(repo.id)}
                    onChange={() => toggleRepo(repo.id)}
                    style={{ accentColor: "var(--c-rust)", width: 16, height: 16, flexShrink: 0 }}
                  />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ fontSize: "0.9375rem", fontWeight: 500, color: "var(--c-ink)", marginBottom: 1 }}>
                      {repo.repoName}
                    </p>
                    <p style={{ fontSize: "0.8125rem", color: "var(--c-muted)", fontFamily: "JetBrains Mono, monospace" }}>
                      {repo.repoFullName}
                    </p>
                  </div>
                  {selectedIds.has(repo.id) && (
                    <span style={{ fontSize: "0.75rem", color: "var(--c-rust)", fontWeight: 500 }}>Selected</span>
                  )}
                </label>
              ))}
            </div>


            {selectMutation.isSuccess && (
              <p style={{ fontSize: "0.875rem", color: "var(--c-pass)", marginTop: 12 }}>
                Selection saved. You're ready for the next step.
              </p>
            )}
          </div>
        )}

        {/* Connected but no repos synced yet */}
        {connected && repos.length === 0 && (
          <div style={card}>
            <p style={{ fontSize: "0.875rem", color: "var(--c-muted)", marginBottom: 14 }}>
              GitHub is connected but no repos are loaded yet. Click Sync to pull your repos from GitHub.
            </p>
            <button
              onClick={() => syncMutation.mutate()}
              disabled={syncMutation.isPending}
              style={primaryButton}
            >
              {syncMutation.isPending ? "Syncing…" : "Sync repos from GitHub"}
            </button>
            {syncMutation.isError && (
              <p style={{ marginTop: 10, fontSize: "0.8125rem", color: "var(--c-fail)" }}>
                {(syncMutation.error as Error)?.message ?? "Sync failed. Check the console."}
              </p>
            )}
          </div>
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
  padding: "20px 22px",
};

const alertBox: React.CSSProperties = {
  border: "1.5px solid",
  borderRadius: 8,
  padding: "12px 16px",
  marginBottom: 20,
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

const primaryButton: React.CSSProperties = {
  display: "flex",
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

const secondaryButton: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 6,
  backgroundColor: "transparent",
  color: "var(--c-ink)",
  border: "1.5px solid var(--c-border)",
  borderRadius: 7,
  padding: "9px 18px",
  fontSize: "0.875rem",
  fontWeight: 500,
  cursor: "pointer",
};

const inlineCode: React.CSSProperties = {
  fontFamily: "JetBrains Mono, monospace",
  fontSize: "0.8125rem",
  backgroundColor: "var(--c-bg2)",
  padding: "1px 5px",
  borderRadius: 4,
};

function GitHubIcon({ size = 18, color = "currentColor" }: { size?: number; color?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0 0 24 12c0-6.63-5.37-12-12-12z" />
    </svg>
  );
}
