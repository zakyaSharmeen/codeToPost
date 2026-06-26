import { useState, useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { signIn, signUp, useSession } from "@/lib/auth-client";
import { useTheme } from "@/context/ThemeContext";

type Mode = "login" | "signup";

export function LoginPage() {
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { theme, toggle } = useTheme();
  const { data: session, isPending } = useSession();

  // Already logged in — send to dashboard and replace history so back button can't return here
  useEffect(() => {
    if (!isPending && session) {
      navigate({ to: "/", replace: true });
    }
  }, [session, isPending, navigate]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      if (mode === "signup") {
        const res = await signUp.email({ name, email, password });
        if (res.error) throw new Error(res.error.message);
      } else {
        const res = await signIn.email({ email, password });
        if (res.error) throw new Error(res.error.message);
      }
      navigate({ to: "/", replace: true });
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ minHeight: "100vh", display: "flex", backgroundColor: "var(--c-bg)", transition: "background-color 0.2s ease" }}>

      {/* Left — dark brand panel (always dark) */}
      <div
        style={{
          width: 420,
          flexShrink: 0,
          backgroundColor: "var(--c-sidebar)",
          display: "none",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: 48,
        }}
        className="lg:!flex"
      >
        <span
          style={{
            fontFamily: "Playfair Display, Georgia, serif",
            fontSize: "1.25rem",
            color: "var(--c-sidebar-ink)",
            fontWeight: 700,
            letterSpacing: "-0.01em",
          }}
        >
          Code to Post
        </span>

        <div>
          <p
            style={{
              fontFamily: "Playfair Display, Georgia, serif",
              fontSize: "1.875rem",
              lineHeight: 1.3,
              color: "var(--c-sidebar-ink)",
              fontWeight: 400,
              marginBottom: 28,
            }}
          >
            Write less.
            <br />
            Ship more.
            <br />
            <em>Prove you know your code.</em>
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {["Connect your GitHub", "Pass the quiz", "Publish everywhere"].map((text, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span
                  style={{
                    fontFamily: "JetBrains Mono, monospace",
                    fontSize: "0.6875rem",
                    color: "var(--c-rust)",
                    fontWeight: 500,
                    minWidth: 18,
                  }}
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span style={{ fontSize: "0.875rem", color: "var(--c-sidebar-muted)" }}>
                  {text}
                </span>
              </div>
            ))}
          </div>
        </div>

        <p
          style={{
            fontFamily: "JetBrains Mono, monospace",
            fontSize: "0.6875rem",
            color: "var(--c-sidebar-faint)",
            letterSpacing: "0.08em",
            textTransform: "uppercase",
          }}
        >
          No posts until you pass. That's the rule.
        </p>
      </div>

      {/* Right — form */}
      <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", padding: 32, position: "relative" }}>

        {/* Theme toggle — top right */}
        <button
          onClick={toggle}
          title={theme === "light" ? "Dark mode" : "Light mode"}
          style={{
            position: "absolute",
            top: 20,
            right: 20,
            background: "none",
            border: "1.5px solid var(--c-border)",
            borderRadius: 8,
            padding: "6px 10px",
            cursor: "pointer",
            color: "var(--c-muted)",
            display: "flex",
            alignItems: "center",
            gap: 6,
            fontSize: "0.75rem",
            transition: "border-color 0.15s",
          }}
        >
          {theme === "light" ? "🌙" : "☀️"}
        </button>

        <div style={{ width: "100%", maxWidth: 380 }}>
          {/* Mobile logo */}
          <p
            style={{
              fontFamily: "Playfair Display, Georgia, serif",
              fontSize: "1.25rem",
              color: "var(--c-ink)",
              fontWeight: 700,
              marginBottom: 32,
            }}
            className="lg:hidden"
          >
            Code to Post
          </p>

          <h1
            style={{
              fontFamily: "Playfair Display, Georgia, serif",
              fontSize: "1.625rem",
              fontWeight: 500,
              color: "var(--c-ink)",
              marginBottom: 6,
              letterSpacing: "-0.02em",
            }}
          >
            {mode === "login" ? "Welcome back" : "Create account"}
          </h1>
          <p style={{ fontSize: "0.875rem", color: "var(--c-muted)", marginBottom: 28 }}>
            {mode === "login"
              ? "Sign in to continue where you left off."
              : "Step 1 of 11 — let's get started."}
          </p>

          <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {mode === "signup" && (
              <div>
                <label style={labelStyle}>Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  placeholder="Your name"
                  style={inputStyle}
                  onFocus={(e) => (e.currentTarget.style.borderColor = "var(--c-rust)")}
                  onBlur={(e) => (e.currentTarget.style.borderColor = "var(--c-border)")}
                />
              </div>
            )}

            <div>
              <label style={labelStyle}>Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder="you@example.com"
                style={inputStyle}
                onFocus={(e) => (e.currentTarget.style.borderColor = "var(--c-rust)")}
                onBlur={(e) => (e.currentTarget.style.borderColor = "var(--c-border)")}
              />
            </div>

            <div>
              <label style={labelStyle}>Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder="••••••••"
                style={inputStyle}
                onFocus={(e) => (e.currentTarget.style.borderColor = "var(--c-rust)")}
                onBlur={(e) => (e.currentTarget.style.borderColor = "var(--c-border)")}
              />
            </div>

            {error && (
              <p
                style={{
                  fontSize: "0.8125rem",
                  color: "var(--c-fail)",
                  padding: "8px 12px",
                  backgroundColor: "var(--c-fail-bg)",
                  borderRadius: 6,
                }}
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              style={{
                backgroundColor: loading ? "var(--c-faint)" : "var(--c-rust)",
                color: "#FFFFFF",
                border: "none",
                borderRadius: 8,
                padding: "11px 0",
                fontSize: "0.9375rem",
                fontWeight: 500,
                cursor: loading ? "not-allowed" : "pointer",
                marginTop: 4,
                transition: "background-color 0.15s",
                letterSpacing: "-0.01em",
              }}
            >
              {loading ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
            </button>
          </form>

          <p style={{ textAlign: "center", fontSize: "0.8125rem", color: "var(--c-muted)", marginTop: 20 }}>
            {mode === "login" ? "No account?" : "Already have one?"}{" "}
            <button
              type="button"
              onClick={() => { setMode(mode === "login" ? "signup" : "login"); setError(""); }}
              style={{
                color: "var(--c-rust)",
                fontWeight: 500,
                background: "none",
                border: "none",
                cursor: "pointer",
                padding: 0,
                fontSize: "0.8125rem",
              }}
            >
              {mode === "login" ? "Sign up" : "Sign in"}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}

const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: "0.8125rem",
  fontWeight: 500,
  color: "var(--c-ink2)",
  marginBottom: 6,
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  border: "1.5px solid var(--c-border)",
  borderRadius: 8,
  padding: "10px 12px",
  fontSize: "0.9375rem",
  color: "var(--c-ink)",
  backgroundColor: "var(--c-surface)",
  outline: "none",
  fontFamily: "Inter, system-ui, sans-serif",
  transition: "border-color 0.15s",
};
