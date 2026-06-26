import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useSession } from "@/lib/auth-client";
import { Layout } from "@/components/Layout";
import {
  useStartPosts,
  usePostsJobStatus,
  useLatestPost,
  useUpdatePost,
  type Post,
} from "@/hooks/usePosts";

export function PostsPage() {
  const { data: session, isPending } = useSession();
  const navigate = useNavigate();

  const startPosts = useStartPosts();
  const latestQ = useLatestPost();
  const updatePost = useUpdatePost();

  const [jobId, setJobId] = useState<string | null>(null);
  const jobStatus = usePostsJobStatus(jobId);

  useEffect(() => {
    if (!isPending && !session) navigate({ to: "/login" });
  }, [session, isPending, navigate]);

  // Resume polling if there's an in-progress job from a previous session
  useEffect(() => {
    const job = latestQ.data?.job;
    if (job && (job.status === "pending" || job.status === "running")) {
      setJobId(job.id);
    }
  }, [latestQ.data?.job]);

  // When job finishes, refetch the post
  useEffect(() => {
    if (jobStatus.data?.status === "done") {
      latestQ.refetch();
      setJobId(null);
    } else if (jobStatus.data?.status === "failed") {
      setJobId(null);
    }
  }, [jobStatus.data?.status]);

  if (isPending || latestQ.isLoading) {
    return (
      <Layout currentStep={9}>
        <div style={{ padding: "52px 32px", maxWidth: 720, margin: "0 auto" }}>
          <p style={mono}>Loading…</p>
        </div>
      </Layout>
    );
  }

  const post = latestQ.data?.post ?? null;
  const isGenerating = !!jobId || jobStatus.data?.status === "pending" || jobStatus.data?.status === "running";
  const isFailed = jobStatus.data?.status === "failed";

  async function handleGenerate() {
    const { jobId: id } = await startPosts.mutateAsync();
    setJobId(id);
  }

  // ── Generating ───────────────────────────────────────────────────────────────
  if (isGenerating) {
    return (
      <Layout currentStep={9}>
        <div style={{ maxWidth: 720, margin: "0 auto", padding: "52px 32px" }}>
          <p style={eyebrow}>Step 9 of 11</p>
          <h1 style={heading}>Writing your posts…</h1>
          <p style={subtext}>The AI is writing your blog post, LinkedIn update, and tweet. This takes about 20–30 seconds.</p>
          <div style={waitBox}>
            <Spinner />
            <p style={{ fontSize: "0.875rem", color: "var(--c-muted)", marginTop: 12 }}>Working on it…</p>
          </div>
          {isFailed && (
            <p style={{ color: "var(--c-fail)", fontSize: "0.875rem", marginTop: 12 }}>
              {jobStatus.data?.error ?? "Generation failed. Try again."}
            </p>
          )}
        </div>
      </Layout>
    );
  }

  // ── No post yet ──────────────────────────────────────────────────────────────
  if (!post) {
    return (
      <Layout currentStep={9}>
        <div style={{ maxWidth: 720, margin: "0 auto", padding: "52px 32px" }}>
          <p style={eyebrow}>Step 9 of 11</p>
          <h1 style={heading}>Ready to write your posts</h1>
          <p style={subtext}>
            You passed the quiz — now the AI will write a blog post, a LinkedIn update, and a tweet based on your topics. You can edit everything before sharing.
          </p>
          <button onClick={handleGenerate} disabled={startPosts.isPending} style={primaryBtn}>
            {startPosts.isPending ? "Starting…" : "Write my posts →"}
          </button>
          {startPosts.isError && (
            <p style={{ marginTop: 10, fontSize: "0.875rem", color: "var(--c-fail)" }}>
              {(startPosts.error as Error)?.message ?? "Failed to start. Try again."}
            </p>
          )}
          {isFailed && (
            <p style={{ marginTop: 10, fontSize: "0.875rem", color: "var(--c-fail)" }}>
              {jobStatus.data?.error ?? "Generation failed. Try again."}
            </p>
          )}
        </div>
      </Layout>
    );
  }

  // ── Posts ready — editable ───────────────────────────────────────────────────
  return (
    <Layout currentStep={10}>
      <div style={{ maxWidth: 720, margin: "0 auto", padding: "52px 32px" }}>
        <p style={eyebrow}>Step 10 of 11</p>
        <h1 style={heading}>Your posts are ready</h1>
        <p style={subtext}>Read and edit each post before sharing. Changes save automatically when you click outside.</p>

        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <PostEditor
            label="Blog post"
            badge="BLOG"
            post={post}
            field="blog"
            onSave={(fields) => updatePost.mutate({ id: post.id, ...fields })}
          />
          <PostEditor
            label="LinkedIn"
            badge="LINKEDIN"
            post={post}
            field="linkedin"
            onSave={(fields) => updatePost.mutate({ id: post.id, ...fields })}
          />
          <PostEditor
            label="Twitter / X"
            badge="TWITTER"
            post={post}
            field="twitter"
            onSave={(fields) => updatePost.mutate({ id: post.id, ...fields })}
          />
        </div>

        <div style={{ marginTop: 36 }}>
          <button onClick={() => navigate({ to: "/share" })} style={primaryBtn}>
            Continue to share →
          </button>
        </div>
      </div>
    </Layout>
  );
}

// ── PostEditor ────────────────────────────────────────────────────────────────

function PostEditor({
  label,
  badge,
  post,
  field,
  onSave,
}: {
  label: string;
  badge: string;
  post: Post;
  field: "blog" | "linkedin" | "twitter";
  onSave: (fields: Record<string, string>) => void;
}) {
  const isBlog = field === "blog";

  const [title, setTitle] = useState(post.blogTitle);
  const [slug, setSlug] = useState(post.blogSlug);
  const [content, setContent] = useState(
    isBlog ? post.blogContent : field === "linkedin" ? post.linkedinContent : post.twitterContent
  );

  function save() {
    if (isBlog) {
      onSave({ blogTitle: title, blogSlug: slug, blogContent: content });
    } else if (field === "linkedin") {
      onSave({ linkedinContent: content });
    } else {
      onSave({ twitterContent: content });
    }
  }

  const twitterOver = field === "twitter" && content.length > 280;

  return (
    <div style={card}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
        <span style={badgeStyle}>{badge}</span>
        <span style={{ fontSize: "0.9375rem", fontWeight: 600, color: "var(--c-ink)" }}>{label}</span>
      </div>

      {isBlog && (
        <>
          <label style={fieldLabel}>Title</label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={save}
            style={inputStyle}
          />
          <label style={{ ...fieldLabel, marginTop: 12 }}>Slug</label>
          <input
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            onBlur={save}
            style={{ ...inputStyle, fontFamily: "JetBrains Mono, monospace", fontSize: "0.8125rem" }}
          />
          <label style={{ ...fieldLabel, marginTop: 12 }}>Content</label>
        </>
      )}

      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        onBlur={save}
        rows={isBlog ? 14 : field === "linkedin" ? 6 : 3}
        style={{
          ...textareaStyle,
          borderColor: twitterOver ? "var(--c-fail)" : "var(--c-border)",
        }}
      />

      {field === "twitter" && (
        <p style={{
          fontSize: "0.75rem",
          fontFamily: "JetBrains Mono, monospace",
          color: twitterOver ? "var(--c-fail)" : "var(--c-muted)",
          marginTop: 6,
          textAlign: "right",
        }}>
          {content.length} / 280
        </p>
      )}
    </div>
  );
}

// ── Spinner ───────────────────────────────────────────────────────────────────

function Spinner() {
  return (
    <div style={{
      width: 40,
      height: 40,
      borderRadius: "50%",
      border: "2.5px solid var(--c-border)",
      borderTopColor: "var(--c-rust)",
      animation: "spin 0.8s linear infinite",
    }} />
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
  marginBottom: 32,
  maxWidth: 540,
};

const mono: React.CSSProperties = {
  fontFamily: "JetBrains Mono, monospace",
  fontSize: "0.8125rem",
  color: "var(--c-muted)",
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

const card: React.CSSProperties = {
  backgroundColor: "var(--c-surface)",
  border: "1.5px solid var(--c-border)",
  borderRadius: 12,
  padding: "24px 28px",
};

const badgeStyle: React.CSSProperties = {
  fontFamily: "JetBrains Mono, monospace",
  fontSize: "0.6875rem",
  fontWeight: 700,
  letterSpacing: "0.08em",
  color: "var(--c-rust)",
  backgroundColor: "var(--c-rust-bg)",
  border: "1px solid var(--c-rust)",
  borderRadius: 4,
  padding: "2px 7px",
};

const fieldLabel: React.CSSProperties = {
  display: "block",
  fontSize: "0.75rem",
  fontFamily: "JetBrains Mono, monospace",
  color: "var(--c-muted)",
  letterSpacing: "0.04em",
  textTransform: "uppercase",
  marginBottom: 6,
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  padding: "9px 12px",
  borderRadius: 7,
  border: "1.5px solid var(--c-border)",
  backgroundColor: "var(--c-bg)",
  color: "var(--c-ink)",
  fontSize: "0.9375rem",
  boxSizing: "border-box",
};

const textareaStyle: React.CSSProperties = {
  width: "100%",
  padding: "10px 12px",
  borderRadius: 7,
  border: "1.5px solid var(--c-border)",
  backgroundColor: "var(--c-bg)",
  color: "var(--c-ink)",
  fontSize: "0.9rem",
  lineHeight: 1.65,
  resize: "vertical",
  fontFamily: "inherit",
  boxSizing: "border-box",
  marginTop: 6,
};

const waitBox: React.CSSProperties = {
  display: "inline-flex",
  flexDirection: "column",
  alignItems: "center",
  padding: "28px 40px",
  backgroundColor: "var(--c-bg2, var(--c-surface))",
  border: "1.5px solid var(--c-border)",
  borderRadius: 10,
};
