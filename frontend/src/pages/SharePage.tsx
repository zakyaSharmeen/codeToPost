import { useState, useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useSession } from "@/lib/auth-client";
import { Layout } from "@/components/Layout";
import { useLatestPost } from "@/hooks/usePosts";
import { useSharePost } from "@/hooks/useShare";

type Platform = "blog" | "twitter" | "linkedin";

const PLATFORM_META: Record<Platform, { label: string; color: string; icon: string; openUrl?: string }> = {
  blog: {
    label: "Blog",
    color: "#7c3aed",
    icon: "✍️",
  },
  twitter: {
    label: "Twitter / X",
    color: "#1d9bf0",
    icon: "𝕏",
    openUrl: "https://twitter.com/compose/tweet",
  },
  linkedin: {
    label: "LinkedIn",
    color: "#0a66c2",
    icon: "in",
    openUrl: "https://www.linkedin.com/feed/",
  },
};

const STORAGE_KEY = "share_platforms";

export function SharePage() {
  const { data: session, isPending } = useSession();
  const navigate = useNavigate();
  const latestQ = useLatestPost();
  const shareMutation = useSharePost();

  // Step 1: pick which platforms you have
  // Step 2: share to those platforms
  const [step, setStep] = useState<1 | 2>(1);
  const [myPlatforms, setMyPlatforms] = useState<Set<Platform>>(new Set());
  const [showConfirm, setShowConfirm] = useState(false);
  const [copied, setCopied] = useState<Platform | null>(null);
  const [opened, setOpened] = useState<Set<Platform>>(new Set());
  const [shared, setShared] = useState(false);

  // Persist platform choice in localStorage
  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed: Platform[] = JSON.parse(saved);
      setMyPlatforms(new Set(parsed));
      if (parsed.length > 0) setStep(2);
    }
  }, []);

  useEffect(() => {
    if (!isPending && !session) navigate({ to: "/login" });
  }, [session, isPending, navigate]);

  const post = latestQ.data?.post ?? null;

  useEffect(() => {
    if (post?.shared) setShared(true);
  }, [post]);

  if (isPending || latestQ.isLoading) {
    return (
      <Layout currentStep={11}>
        <div style={{ padding: "52px 32px", maxWidth: 680, margin: "0 auto" }}>
          <p style={mono}>Loading…</p>
        </div>
      </Layout>
    );
  }

  if (!post) {
    return (
      <Layout currentStep={11}>
        <div style={{ maxWidth: 680, margin: "0 auto", padding: "52px 32px" }}>
          <p style={eyebrow}>Step 11 of 11</p>
          <h1 style={heading}>No posts yet</h1>
          <p style={subtext}>Go back and generate your posts first.</p>
          <button onClick={() => navigate({ to: "/posts" })} style={primaryBtn}>← Back to posts</button>
        </div>
      </Layout>
    );
  }

  function togglePlatform(p: Platform) {
    setMyPlatforms((prev) => {
      const next = new Set(prev);
      next.has(p) ? next.delete(p) : next.add(p);
      return next;
    });
  }

  function savePlatforms() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...myPlatforms]));
    setStep(2);
  }

  function getPostContent(p: Platform): string {
    if (p === "blog") return `# ${post!.blogTitle}\n\nslug: ${post!.blogSlug}\n\n${post!.blogContent}`;
    if (p === "twitter") return post!.twitterContent;
    return post!.linkedinContent;
  }

  async function handleShare(p: Platform) {
    const content = getPostContent(p);
    await navigator.clipboard.writeText(content);
    setCopied(p);
    setTimeout(() => setCopied(null), 2500);

    const meta = PLATFORM_META[p];
    if (meta.openUrl) {
      window.open(meta.openUrl, "_blank", "noopener,noreferrer");
    }

    setOpened((prev) => new Set([...prev, p]));

    // Mark as shared in DB once at least one platform is shared
    if (!shared) {
      await shareMutation.mutateAsync(post!.id).catch(() => {});
      setShared(true);
    }
  }

  async function handleShareAll() {
    setShowConfirm(false);
    for (const p of myPlatforms) {
      await handleShare(p);
    }
  }

  // ── Step 1: Which platforms do you have? ─────────────────────────────────────
  if (step === 1) {
    return (
      <Layout currentStep={11}>
        <div style={{ maxWidth: 680, margin: "0 auto", padding: "52px 32px" }}>
          <p style={eyebrow}>Step 11 of 11</p>
          <h1 style={heading}>Which platforms do you have?</h1>
          <p style={subtext}>
            Select the ones you use. We'll only show options for those when you share.
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginBottom: 32 }}>
            {(["blog", "twitter", "linkedin"] as Platform[]).map((p) => {
              const meta = PLATFORM_META[p];
              const sel = myPlatforms.has(p);
              return (
                <button
                  key={p}
                  onClick={() => togglePlatform(p)}
                  style={{
                    display: "flex", alignItems: "center", gap: 16,
                    padding: "16px 20px",
                    borderRadius: 10,
                    border: `1.5px solid ${sel ? meta.color : "var(--c-border)"}`,
                    backgroundColor: sel
                      ? `color-mix(in srgb, ${meta.color} 8%, var(--c-surface))`
                      : "var(--c-surface)",
                    cursor: "pointer",
                    textAlign: "left",
                    transition: "border-color 0.15s, background-color 0.15s",
                  }}
                >
                  {/* Checkbox */}
                  <div style={{
                    width: 22, height: 22, borderRadius: 6, flexShrink: 0,
                    border: `2px solid ${sel ? meta.color : "var(--c-border)"}`,
                    backgroundColor: sel ? meta.color : "transparent",
                    display: "flex", alignItems: "center", justifyContent: "center",
                  }}>
                    {sel && (
                      <svg width="12" height="9" viewBox="0 0 12 9" fill="none">
                        <path d="M1 4.5L4.5 8L11 1" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </div>

                  {/* Icon */}
                  <div style={{
                    width: 40, height: 40, borderRadius: 8, flexShrink: 0,
                    backgroundColor: `color-mix(in srgb, ${meta.color} 12%, transparent)`,
                    border: `1px solid ${meta.color}`,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: p === "twitter" ? "1rem" : "0.9rem",
                    fontWeight: 700, color: meta.color,
                    fontFamily: p === "linkedin" ? "sans-serif" : "inherit",
                  }}>
                    {meta.icon}
                  </div>

                  <div>
                    <p style={{ fontSize: "0.9375rem", fontWeight: 600, color: "var(--c-ink)", marginBottom: 2 }}>
                      {meta.label}
                    </p>
                    <p style={{ fontSize: "0.8125rem", color: "var(--c-muted)" }}>
                      {p === "blog" && "Copies your post — paste into your blog editor"}
                      {p === "twitter" && "Copies your tweet and opens X.com to post"}
                      {p === "linkedin" && "Copies your post and opens LinkedIn so you can paste and publish"}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <button
            onClick={savePlatforms}
            disabled={myPlatforms.size === 0}
            style={{
              ...primaryBtn,
              opacity: myPlatforms.size === 0 ? 0.4 : 1,
              cursor: myPlatforms.size === 0 ? "not-allowed" : "pointer",
            }}
          >
            Continue →
          </button>
        </div>
      </Layout>
    );
  }

  // ── Step 2: Share to your platforms ──────────────────────────────────────────
  const platforms = [...myPlatforms] as Platform[];
  const allOpened = platforms.every((p) => opened.has(p));

  return (
    <Layout currentStep={11}>
      <div style={{ maxWidth: 680, margin: "0 auto", padding: "52px 32px" }}>
        <p style={eyebrow}>Step 11 of 11</p>
        <h1 style={heading}>Share your posts</h1>
        <p style={subtext}>
          Click each platform to copy your post and open that site. Then just paste and publish.
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: 16, marginBottom: 32 }}>
          {platforms.map((p) => {
            const meta = PLATFORM_META[p];
            const isOpened = opened.has(p);
            const isCopied = copied === p;
            const content = getPostContent(p);

            return (
              <div key={p} style={{
                ...card,
                borderColor: isOpened ? "var(--c-pass)" : "var(--c-border)",
                backgroundColor: isOpened ? "var(--c-pass-bg)" : "var(--c-surface)",
              }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    {/* Platform icon */}
                    <div style={{
                      width: 36, height: 36, borderRadius: 7,
                      backgroundColor: `color-mix(in srgb, ${meta.color} 12%, transparent)`,
                      border: `1px solid ${meta.color}`,
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: p === "twitter" ? "0.9rem" : "0.8rem",
                      fontWeight: 700, color: meta.color,
                      fontFamily: p === "linkedin" ? "sans-serif" : "inherit",
                      flexShrink: 0,
                    }}>
                      {meta.icon}
                    </div>
                    <span style={{ fontSize: "0.9375rem", fontWeight: 600, color: isOpened ? "var(--c-pass)" : "var(--c-ink)" }}>
                      {meta.label}
                    </span>
                    {isOpened && (
                      <span style={{ fontSize: "0.75rem", color: "var(--c-pass)", fontWeight: 500 }}>
                        ✓ Opened
                      </span>
                    )}
                  </div>

                  <button
                    onClick={() => handleShare(p)}
                    style={{
                      backgroundColor: isOpened ? "transparent" : meta.color,
                      color: isOpened ? meta.color : "#fff",
                      border: `1.5px solid ${meta.color}`,
                      borderRadius: 7,
                      padding: "7px 16px",
                      fontSize: "0.8125rem",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    {isCopied
                      ? "Copied!"
                      : isOpened
                      ? p === "blog" ? "Copy again" : "Open again"
                      : p === "blog"
                      ? "Copy post"
                      : `Copy & open ${meta.label}`}
                  </button>
                </div>

                {/* Preview */}
                <p style={{
                  fontSize: "0.8125rem",
                  color: "var(--c-muted)",
                  lineHeight: 1.6,
                  whiteSpace: "pre-wrap",
                  maxHeight: 72,
                  overflow: "hidden",
                  WebkitMaskImage: "linear-gradient(to bottom, black 60%, transparent 100%)",
                }}>
                  {content.slice(0, 200)}
                </p>
              </div>
            );
          })}
        </div>

        {!showConfirm && !allOpened && (
          <button onClick={() => setShowConfirm(true)} style={primaryBtn}>
            Share to all {platforms.length} platform{platforms.length > 1 ? "s" : ""} at once →
          </button>
        )}

        {showConfirm && (
          <div style={confirmBox}>
            <p style={{ fontSize: "0.9375rem", fontWeight: 600, color: "var(--c-ink)", marginBottom: 8 }}>
              Are you sure?
            </p>
            <p style={{ fontSize: "0.875rem", color: "var(--c-muted)", marginBottom: 18, lineHeight: 1.6 }}>
              Your post text will be copied and each platform will open in a new tab. This will be recorded and cannot be undone.
            </p>
            <div style={{ display: "flex", gap: 10 }}>
              <button onClick={handleShareAll} disabled={shareMutation.isPending} style={primaryBtn}>
                {shareMutation.isPending ? "Working…" : "Yes, share now"}
              </button>
              <button onClick={() => setShowConfirm(false)} style={secondaryBtn}>Cancel</button>
            </div>
          </div>
        )}

        {allOpened && (
          <div style={{ marginTop: 8 }}>
            <p style={{ fontSize: "0.875rem", color: "var(--c-pass)", marginBottom: 14 }}>
              ✓ All platforms opened. Paste and publish on each one.
            </p>
            <button onClick={() => navigate({ to: "/" })} style={secondaryBtn}>← Back to dashboard</button>
          </div>
        )}

        <div style={{ marginTop: 20 }}>
          <button
            onClick={() => { setStep(1); setMyPlatforms(new Set()); localStorage.removeItem(STORAGE_KEY); }}
            style={ghostBtn}
          >
            Change platforms
          </button>
          <span style={{ margin: "0 8px", color: "var(--c-border)" }}>·</span>
          <button onClick={() => navigate({ to: "/posts" })} style={ghostBtn}>← Edit posts</button>
        </div>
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

const mono: React.CSSProperties = {
  fontFamily: "JetBrains Mono, monospace",
  fontSize: "0.8125rem",
  color: "var(--c-muted)",
};

const card: React.CSSProperties = {
  border: "1.5px solid var(--c-border)",
  borderRadius: 12,
  padding: "18px 20px",
  transition: "border-color 0.15s, background-color 0.15s",
};

const confirmBox: React.CSSProperties = {
  backgroundColor: "var(--c-surface)",
  border: "1.5px solid var(--c-border)",
  borderRadius: 12,
  padding: "22px 26px",
};

const primaryBtn: React.CSSProperties = {
  backgroundColor: "var(--c-ink)",
  color: "var(--c-bg)",
  border: "none",
  borderRadius: 8,
  padding: "11px 22px",
  fontSize: "0.9375rem",
  fontWeight: 600,
  cursor: "pointer",
};

const secondaryBtn: React.CSSProperties = {
  backgroundColor: "transparent",
  color: "var(--c-ink)",
  border: "1.5px solid var(--c-border)",
  borderRadius: 8,
  padding: "11px 22px",
  fontSize: "0.9375rem",
  fontWeight: 500,
  cursor: "pointer",
};

const ghostBtn: React.CSSProperties = {
  backgroundColor: "transparent",
  color: "var(--c-muted)",
  border: "none",
  padding: "0",
  fontSize: "0.8125rem",
  cursor: "pointer",
  textDecoration: "underline",
};
