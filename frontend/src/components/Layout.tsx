import { signOut, useSession } from "@/lib/auth-client";
import { useNavigate } from "@tanstack/react-router";
import { useTheme } from "@/context/ThemeContext";

const STEPS = [
  { step: 1,  label: "Sign in",        route: "/login"   },
  { step: 2,  label: "Connect GitHub", route: "/github"  },
  { step: 3,  label: "Scan commits",   route: "/"        },
  { step: 4,  label: "See topics",     route: "/topics"  },
  { step: 5,  label: "Pick topics",    route: "/topics"  },
  { step: 6,  label: "Take quiz",      route: "/quiz"    },
  { step: 7,  label: "Answer",         route: "/quiz"    },
  { step: 8,  label: "Results",        route: "/quiz"    },
  { step: 9,  label: "Posts ready",    route: "/posts"   },
  { step: 10, label: "Edit posts",     route: "/posts"   },
  { step: 11, label: "Share",          route: "/share"   },
];

type Props = {
  children: React.ReactNode;
  currentStep: number;
};

export function Layout({ children, currentStep }: Props) {
  const { data: session } = useSession();
  const { theme, toggle } = useTheme();
  const navigate = useNavigate();

  async function handleLogout() {
    await signOut();
    navigate({ to: "/login" });
  }

  return (
    <div style={{ display: "flex", minHeight: "100vh" }}>
      {/* Sidebar */}
      <aside
        style={{
          width: 220,
          flexShrink: 0,
          backgroundColor: "var(--c-sidebar)",
          display: "flex",
          flexDirection: "column",
          position: "sticky",
          top: 0,
          height: "100vh",
        }}
      >
        {/* Logo */}
        <div
          style={{
            padding: "22px 20px 18px",
            borderBottom: "1px solid var(--c-sidebar-border)",
          }}
        >
          <span
            style={{
              fontFamily: "Playfair Display, Georgia, serif",
              fontSize: "1.0625rem",
              color: "var(--c-sidebar-ink)",
              fontWeight: 700,
              letterSpacing: "-0.01em",
            }}
          >
            Code to Post
          </span>
        </div>

        {/* Step rail */}
        <nav
          className="step-rail"
          style={{ flex: 1, padding: "16px 16px", overflowY: "auto" }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
            {STEPS.map(({ step, label, route }) => {
              const done   = step < currentStep;
              const active = step === currentStep;
              const locked = step > currentStep;
              const clickable = done || active;

              return (
                <div
                  key={step}
                  onClick={() => clickable && navigate({ to: route })}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "5px 0",
                    position: "relative",
                    zIndex: 10,
                    cursor: clickable ? "pointer" : "default",
                    borderRadius: 6,
                  }}
                >
                  {/* Dot */}
                  <div
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: "50%",
                      flexShrink: 0,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: done
                        ? "var(--c-pass)"
                        : active
                        ? "var(--c-rust)"
                        : "transparent",
                      border: locked
                        ? "1.5px solid var(--c-sidebar-border)"
                        : "none",
                    }}
                  >
                    {done ? (
                      <svg width="11" height="11" viewBox="0 0 11 11" fill="none">
                        <path
                          d="M2 5.5L4.5 8L9 3"
                          stroke="var(--c-sidebar-ink)"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ) : (
                      <span
                        style={{
                          fontFamily: "JetBrains Mono, monospace",
                          fontSize: "0.6rem",
                          color: active ? "var(--c-sidebar-ink)" : "var(--c-sidebar-muted)",
                          fontWeight: 500,
                        }}
                      >
                        {step}
                      </span>
                    )}
                  </div>

                  {/* Label */}
                  <span
                    style={{
                      fontSize: "0.8125rem",
                      fontWeight: active ? 500 : 400,
                      color: done
                        ? "var(--c-sidebar-muted)"
                        : active
                        ? "var(--c-sidebar-ink)"
                        : "#4A4742",
                      letterSpacing: active ? "-0.01em" : 0,
                    }}
                  >
                    {label}
                  </span>
                </div>
              );
            })}
          </div>
        </nav>

        {/* Footer */}
        <div
          style={{
            padding: "12px 16px 18px",
            borderTop: "1px solid var(--c-sidebar-border)",
          }}
        >
          {/* Theme toggle */}
          <button
            onClick={toggle}
            title={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              background: "none",
              border: "none",
              cursor: "pointer",
              padding: "4px 0",
              marginBottom: 10,
              color: "var(--c-sidebar-muted)",
              fontSize: "0.75rem",
            }}
          >
            {theme === "light" ? (
              <MoonIcon />
            ) : (
              <SunIcon />
            )}
            <span style={{ fontFamily: "JetBrains Mono, monospace", fontSize: "0.6875rem", letterSpacing: "0.02em" }}>
              {theme === "light" ? "Dark mode" : "Light mode"}
            </span>
          </button>

          <button
            onClick={() => navigate({ to: "/history" })}
            style={{
              fontSize: "0.75rem",
              color: "var(--c-sidebar-muted)",
              background: "none",
              border: "none",
              cursor: "pointer",
              padding: 0,
              letterSpacing: "0.02em",
              marginBottom: 8,
              display: "block",
              transition: "color 0.15s",
            }}
            onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.color = "var(--c-sidebar-ink)")}
            onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.color = "var(--c-sidebar-muted)")}
          >
            History →
          </button>

          <p
            style={{
              fontSize: "0.75rem",
              color: "var(--c-sidebar-muted)",
              marginBottom: 6,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {session?.user?.email}
          </p>
          <button
            onClick={handleLogout}
            style={{
              fontSize: "0.75rem",
              color: "var(--c-sidebar-muted)",
              background: "none",
              border: "none",
              cursor: "pointer",
              padding: 0,
              letterSpacing: "0.02em",
              transition: "color 0.15s",
            }}
            onMouseEnter={(e) => ((e.currentTarget as HTMLElement).style.color = "var(--c-sidebar-ink)")}
            onMouseLeave={(e) => ((e.currentTarget as HTMLElement).style.color = "var(--c-sidebar-muted)")}
          >
            Sign out →
          </button>
        </div>
      </aside>

      {/* Main */}
      <main
        style={{
          flex: 1,
          overflowY: "auto",
          backgroundColor: "var(--c-bg)",
          transition: "background-color 0.2s ease",
        }}
      >
        {children}
      </main>
    </div>
  );
}

function MoonIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="5" />
      <line x1="12" y1="1" x2="12" y2="3" />
      <line x1="12" y1="21" x2="12" y2="23" />
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64" />
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78" />
      <line x1="1" y1="12" x2="3" y2="12" />
      <line x1="21" y1="12" x2="23" y2="12" />
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36" />
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22" />
    </svg>
  );
}
