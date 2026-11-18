"use client";
import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  Bell,
  Camera,
  CarFront,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Clock3,
  Download,
  Eye,
  FileBarChart,
  Fingerprint,
  Gauge,
  LayoutDashboard,
  LogOut,
  Menu,
  MoreHorizontal,
  Plus,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  Users,
  Video,
  X,
  ScanFace,
  PawPrint,
  Route,
  Timer,
} from "lucide-react";
import { RouteContent } from "./route-content";

const BRAND = "IDSID EyeGurd AI";
const API = process.env.NEXT_PUBLIC_API_URL || "";

const HERO = {
  eyebrow: "AI GATE & CAMERA INTELLIGENCE",
  headlineTop: "One AI camera system.",
  headlineEnd: "Every movement, understood.",
  sub: "Multi-face detection, number plate reading, animal alerts and cross-camera tracking, from the CCTV you already have.",
  cta: { label: "Access your workspace", href: "/login" },
  note: "Works with RTSP IP cameras",
  rotateMs: 2400,
  rotating: [
    { icon: ScanFace, label: "AI Face Recognition" },
    { icon: CarFront, label: "AI Number Plate OCR" },
    { icon: PawPrint, label: "Animal Detection" },
    { icon: Route, label: "Vehicle Tracking" },
    { icon: Timer, label: "Race Tracking" },
  ],
  floats: [
    { icon: ScanFace, title: "5 faces detected", sub: "Gate 1 · live", img: "/images/SurveillanceDashboard.png" },
    { icon: CarFront, title: "MH 12 AB 1234", sub: "Plate read · 97%", img: "/images/plate.png" },
    { icon: PawPrint, title: "Animal detected", sub: "North fence · alert", img: "/images/animal.png" },
    { icon: Timer, title: "Runner #214", sub: "Lap 3 · 04:12.6", img: "/images/race.jpg" },
  ],
};
const LOGIN = {
    boxes: [
    { icon: ScanFace, label: "FACE 98%", img: "/images/SurveillanceDashboard.png", x: "76%", y: "9%", w: 120, h: 130, d: 0 },
    { icon: CarFront, label: "PLATE MH12", img: "/images/plate.png", x: "70%", y: "34%", w: 150, h: 96, d: 1.4 },
    { icon: PawPrint, label: "ANIMAL 94%", img: "/images/animal.png", x: "79%", y: "55%", w: 120, h: 100, d: 2.8 },
    { icon: Route, label: "VEHICLE TRACK", img: "/images/tracking.jpg", x: "68%", y: "74%", w: 160, h: 96, d: 4.2 },
  ],
  eyebrow: "AI GATE & CAMERA INTELLIGENCE",
  headTop: "Smarter gates.",
  headEnd: "Safer every day.",
  sub: "One AI platform to recognise faces, read number plates, detect animals and track people and vehicles across all your cameras.",
  items: [
    { icon: ScanFace, title: "AI Face Recognition", text: "Identify many people in one frame." },
    { icon: CarFront, title: "AI Number Plate OCR", text: "Read plates, log every entry and exit." },
    { icon: PawPrint, title: "Animal Detection", text: "Instant alerts for animals near gates." },
    { icon: Route, title: "Vehicle & Race Tracking", text: "Follow targets from camera to camera." },
    { icon: ShieldAlert, title: "Instant Alerts", text: "Know about unauthorized entry at once." },
    { icon: FileBarChart, title: "Day-wise Reports", text: "Clear, camera-level activity reports." },
  ],
};
type User = { full_name: string; role: string; email?: string };
type Dashboard = {
  today: {
    authorized_faces: number;
    unauthorized_faces: number;
    animals: number;
    authorized_vehicles: number;
    unauthorized_vehicles: number;
    alerts: number;
  };
  new_alerts: number;
  registered_persons: number;
  registered_vehicles: number;
  cameras_total: number;
  cameras_online: number;
};
type AlertItem = {
  id: string | number;
  type: string;
  message: string;
  created_at: string;
  status: string;
  camera_id: string | number;
  person_name?: string;
  plate?: string;
};
type ApiResult<T> = { total: number; items: T[] };

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const token =
    typeof window !== "undefined" ? sessionStorage.getItem("ag-token") : null;
  const response = await fetch(`${API}/api${path}`, {
    ...init,
    headers: {
      ...(init?.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
    },
  });
  if (response.status === 401 && typeof window !== "undefined") {
    sessionStorage.removeItem("ag-token");
    if (window.location.pathname !== "/login") window.location.assign("/login");
    throw new Error("Session expired");
  }
  if (response.status === 403)
    window.dispatchEvent(new CustomEvent("ag-forbidden"));
  if (!response.ok)
    throw new Error(
      response.status === 404
        ? "The API endpoint is unavailable."
        : `Request failed (${response.status}).`,
    );
  if (response.status === 204) return undefined as T;
  return response.json();
}

const nav = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Live Monitoring", href: "/live", icon: Video },
  { label: "Detections Log", href: "/detections", icon: Activity },
  { label: "Face Registry", href: "/faces", icon: Fingerprint },
  { label: "Vehicles & Plates", href: "/vehicles", icon: CarFront },
  { label: "Alerts", href: "/alerts", icon: ShieldAlert },
  { label: "Trace", href: "/trace", icon: Search },
  { label: "Reports", href: "/reports", icon: FileBarChart },
  { label: "Cameras", href: "/cameras", icon: Camera },
  { label: "Users & Roles", href: "/users", icon: Users },
  { label: "Settings", href: "/settings", icon: Settings },
];
const modules: Record<
  string,
  { title: string; desc: string; endpoint: string; icon: typeof Activity }
> = {
  "/live": {
    title: "Live Monitoring",
    desc: "Watch the live camera feed and AI detections as they happen.",
    endpoint: "/live/api/state",
    icon: Video,
  },
  "/detections": {
    title: "Detections Log",
    desc: "Search, filter, and review face, animal, and vehicle detections.",
    endpoint: "/detections/faces?limit=50&offset=0",
    icon: Activity,
  },
  "/faces": {
    title: "Face Registry",
    desc: "Manage registered people, access permissions, and enrollment.",
    endpoint: "/persons",
    icon: Fingerprint,
  },
  "/vehicles": {
    title: "Vehicles & Plates",
    desc: "Manage vehicle access and review plate reads.",
    endpoint: "/vehicles",
    icon: CarFront,
  },
  "/alerts": {
    title: "Alerts",
    desc: "Review security events and coordinate incident response.",
    endpoint: "/alerts?limit=50&offset=0",
    icon: ShieldAlert,
  },
  "/trace": {
    title: "Police Trace",
    desc: "Trace a person or plate across cameras and time.",
    endpoint: "/detections/vehicles?limit=50&offset=0",
    icon: Search,
  },
  "/reports": {
    title: "Reports",
    desc: "Review camera activity and detection trends.",
    endpoint: "/reports/daily",
    icon: FileBarChart,
  },
  "/cameras": {
    title: "Cameras",
    desc: "Monitor camera health and configure connected feeds.",
    endpoint: "/cameras",
    icon: Camera,
  },
  "/users": {
    title: "Users & Roles",
    desc: "Manage platform access and role assignments.",
    endpoint: "/users",
    icon: Users,
  },
  "/settings": {
    title: "Settings",
    desc: "Profile and system health information.",
    endpoint: "/auth/me",
    icon: Settings,
  },
};
function useResource<T>(path: string, refreshMs = 0, enabled = true) {
  const [data, setData] = useState<T | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(enabled),
    [tick, setTick] = useState(0);
  useEffect(() => {
    if (!enabled) { setLoading(false); return; } let alive = true;
    const load = async () => {
      try {
        const result = await api<T>(path);
        if (alive) {
          setData(result);
          setError("");
        }
      } catch (e) {
        if (alive)
          setError(e instanceof Error ? e.message : "Unable to load data.");
      } finally {
        if (alive) setLoading(false);
      }
    };
    void load();
    const timer = refreshMs
      ? window.setInterval(() => setTick((v) => v + 1), refreshMs)
      : undefined;
    return () => {
      alive = false;
      if (timer) window.clearInterval(timer);
    };
  }, [path, refreshMs, tick, enabled]);
  return {
    data,
    error,
    loading,
    retry: () => {
      setLoading(true);
      setTick((v) => v + 1);
    },
  };
}
function dateTime(value?: string) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.valueOf())
    ? value
    : new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);
}

export default function Home() {
  const pathname = usePathname() || "/",
    router = useRouter();
  const [user, setUser] = useState<User | null>(null),
    [mobileOpen, setMobileOpen] = useState(false),
    [query, setQuery] = useState(""),
    [loginError, setLoginError] = useState(""),
    [pending, setPending] = useState(false),
    [showPassword, setShowPassword] = useState(false),
    [toast, setToast] = useState("");
  const isLogin = pathname === "/login",
    isPublic = pathname === "/" || isLogin,
    current = pathname === "/" ? "/dashboard" : pathname;
  const alerts = useResource<{
    New: number;
    Acknowledged: number;
    Resolved: number;
}>("/alerts/counts", 5000, !isPublic);
  const count = alerts.data?.New || 0;
  useEffect(() => {
    const token = sessionStorage.getItem("ag-token");
    if (token)
      void api<User>("/auth/me")
        .then(setUser)
        .catch(() => setUser(null));
    if (!token && !isPublic) router.replace("/login");
  }, [pathname, isPublic, router]);
  useEffect(() => {
    const handler = () => {
      setToast("You do not have permission to perform that action.");
      window.setTimeout(() => setToast(""), 3500);
    };
    window.addEventListener("ag-forbidden", handler);
    return () => window.removeEventListener("ag-forbidden", handler);
  }, []);
  const doLogin = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPending(true);
    setLoginError("");
    const form = new FormData(event.currentTarget);
    try {
      const body = new URLSearchParams({
        username: String(form.get("email")),
        password: String(form.get("password")),
      });
      const response = await fetch(`${API}/api/auth/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body,
      });
      if (!response.ok) throw new Error("wrong email or password");
      const value = await response.json();
      sessionStorage.setItem("ag-token", value.access_token);
      setUser({ full_name: value.name, role: value.role });
      router.push("/dashboard");
    } catch {
      setLoginError("wrong email or password");
    } finally {
      setPending(false);
    }
  };
  if (isPublic)
    return (
      <PublicPage
        isLogin={isLogin}
        onLogin={doLogin}
        error={loginError}
        pending={pending}
        showPassword={showPassword}
        togglePassword={() => setShowPassword((v) => !v)}
      />
    );
  const allowed =
    user?.role?.toLowerCase() === "admin" || pathname !== "/users";
  if (!allowed && pathname === "/users")
    return <div className="loading-screen">Checking your access…</div>;
  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
        <BrandMark />
        <div className="workspace-label">OPERATIONS</div>
        <nav aria-label="Main navigation">
          {nav
            .filter(
              (i) =>
                i.href !== "/users" || user?.role?.toLowerCase() === "admin",
            )
            .map((item) => {
              const Icon = item.icon;
              const active = current === item.href;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  className={`nav-item ${active ? "active" : ""}`}
                  onClick={() => setMobileOpen(false)}
                >
                  <Icon size={18} />
                  <span>{item.label}</span>
                  {item.href === "/alerts" && count > 0 && (
                    <b className="nav-count">{count}</b>
                  )}
                </a>
              );
            })}
        </nav>
        <div className="side-bottom">
          <div className="secure-note">
            <span className="secure-icon">
              <Shield size={16} />
            </span>
            <div>
              <strong>
                {alerts.error ? "API unreachable" : "System protected"}
              </strong>
              <small>
                {alerts.error
                  ? "Check API connection"
                  : alerts.loading
                    ? "Connecting to API"
                    : "All systems operational"}
              </small>
            </div>
            <span className="online-dot" />
          </div>
          <button
            className="logout"
            onClick={() => {
              sessionStorage.removeItem("ag-token");
              router.push("/");
            }}
          >
            <LogOut size={17} /> Sign out
          </button>
          <div className="side-foot">
            IDSID EyeGurd AI <span>v1.0.0</span>
          </div>
        </div>
      </aside>
      {mobileOpen && (
        <button
          aria-label="Close menu"
          className="scrim"
          onClick={() => setMobileOpen(false)}
        />
      )}
      <div className="main-column">
        <header className="topbar">
          <button
            className="mobile-menu icon-button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle menu"
          >
            <Menu size={19} />
          </button>
          <div className="crumb">
            <span>Workspace</span>
            <ChevronRight size={14} />
            <strong>
              {nav.find((i) => i.href === current)?.label || "Dashboard"}
            </strong>
          </div>
          <div className="top-actions">
            <label className="searchbox">
              <Search size={16} />
              <input
                aria-label="Search"
                placeholder="Search anything..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              <kbd>⌘ K</kbd>
            </label>
            <span className="header-pill engine">
              <span className="engine-pulse" /> API{" "}
              <b>
                {alerts.error
                  ? "Offline"
                  : alerts.loading
                    ? "Connecting"
                    : "Connected"}
              </b>
            </span>
            <button
              aria-label={`${count} new alerts`}
              className="icon-button notification"
              onClick={() => router.push("/alerts")}
            >
              <Bell size={19} />
              {count > 0 && <i>{count}</i>}
            </button>
            <div className="user-block">
              <div className="avatar">
                {(user?.full_name || "OP").slice(0, 1).toUpperCase()}
              </div>
              <div>
                <strong>{user?.full_name || "Operator"}</strong>
                <small>{user?.role || "Security team"}</small>
              </div>
                 <ChevronDown size={15} /><button className="icon-button" style={{ width: 34, height: 34 }} aria-label="Sign out" title="Sign out" onClick={() => { sessionStorage.removeItem("ag-token"); router.push("/login"); }}><LogOut size={17} /></button>
            </div>
          </div>
        </header>
        <main className="content">
          {current === "/dashboard" ? (
            <Dashboard
              count={count}
              onAlert={() => router.push("/alerts")}
              user={user}
            />
          ) : (
            <RouteContent pathname={current} query={query} user={user} />
          )}
        </main>
        <footer className="main-footer">
          <span>© 2025 {BRAND}. All rights reserved.</span>
          <span>
            <i className={alerts.error ? "" : "online-dot"} />{" "}
            {alerts.error
              ? "API unavailable"
              : alerts.loading
                ? "Connecting to API"
                : "All systems operational"}
          </span>
        </footer>
      </div>
      {toast && (
        <div className="toast">
          <AlertTriangle size={17} />
          {toast}
        </div>
      )}
    </div>
  );
}

function BrandMark({ href = "/" }: { href?: string }) {
  return (
    <a href={href} className="brand">
      <Image
        src="/logo.png"
        alt="IDSID logo"
        width={160}
        height={127}
        className="brand-logo"
        priority
      />
      <div>
        <strong>IDSID EyeGurd AI</strong>
        <small>INTELLIGENCE PLATFORM</small>
      </div>
    </a>
  );
}
function PublicPage({
  isLogin,
  onLogin,
  error,
  pending,
  showPassword,
  togglePassword,
}: {
  isLogin: boolean;
  onLogin: (e: React.FormEvent<HTMLFormElement>) => void;
  error: string;
  pending: boolean;
  showPassword: boolean;
  togglePassword: () => void;
}) {
  const [wordIdx, setWordIdx] = useState(0);
  useEffect(() => {
    const t = window.setInterval(
      () => setWordIdx((v) => (v + 1) % HERO.rotating.length),
      HERO.rotateMs,
    );
    return () => window.clearInterval(t);
  }, []);
  const features = [
    { icon: ScanFace, title: "Multiple face detection", text: "Recognise many people in a single frame, even in crowded areas.", img: "/images/SurveillanceDashboard.png" },
    { icon: CarFront, title: "Number plate reading", text: "Read vehicle plates automatically and log every entry and exit.", img: "/images/plate.png" },
    { icon: PawPrint, title: "Animal detection", text: "Spot stray animals near gates and restricted areas instantly.", img: "/images/animal.png" },
    { icon: Route, title: "Cross-camera tracking", text: "Follow a person or vehicle smoothly from one camera to the next.", img: "/images/tracking.jpg" },
    { icon: ShieldAlert, title: "Proactive alerts", text: "Get notified about unauthorized people and vehicles.", img: "/images/alert.jpg" },
    { icon: FileBarChart, title: "Day-wise reports", text: "Understand daily activity with clear, camera-level reporting.", img: "/images/report.jpg" },
  ];
  const useCases = [
    { icon: Timer, title: "Race tracking", text: "Track runners and participants across cameras with accurate timing.", img: "/images/race.jpg" },
    { icon: Users, title: "Gates & campuses", text: "Manage people and vehicle movement for societies, schools and offices.", img: "/images/gate.jpg" },
    { icon: PawPrint, title: "Wildlife & farms", text: "Get early warning when animals approach protected areas.", img: "/images/wildlife.jpg" },
  ];
  if (isLogin)
    return (
      <div className="login-layout">
        <section className="login-story">
          <div className="ai-bg" aria-hidden="true">
            <div className="ai-grid" />
            <div className="ai-sweep" />
            <div className="ai-radar" />
                        {LOGIN.boxes.map(({ icon: BIcon, img, ...b }) => (
              <div
                className="ai-box"
                key={b.label}
                style={
                  {
                    "--x": b.x,
                    "--y": b.y,
                    "--w": `${b.w}px`,
                    "--h": `${b.h}px`,
                    "--d": `${b.d}s`,
                  } as React.CSSProperties
                }
              >
                                <span className="ai-tag"><BIcon size={11} /> {b.label}</span>
                <img src={img} alt="" />
                <em className="ai-box-scan" />
              </div>
            ))}
          </div>
          <BrandMark />
                    <div className="story-copy">
            <div className="eyebrow"><span /> {LOGIN.eyebrow}</div>
            <h1>
              {LOGIN.headTop}
              <br />
              <span>{LOGIN.headEnd}</span>
            </h1>
            <p>{LOGIN.sub}</p>
            <div className="login-features">
              {LOGIN.items.map(({ icon: Icon, title, text }, i) => (
                <div
                  className="login-feature"
                  key={title}
                  style={{ animationDelay: `${i * 120}ms` }}
                >
                  <div className="lf-icon" style={{ animationDelay: `${i * 0.8}s` }}>
                    <Icon size={18} />
                  </div>
                  <div>
                    <strong>{title}</strong>
                    <small>{text}</small>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="story-footer">
            <span>© 2026 IDSID EyeGurd AI</span>
            <span>
              Secure by design <Shield size={14} />
            </span>
          </div>
        </section>
        <section className="login-form-side">
          <a href="/" className="back-home">
            <ChevronLeft size={16} /> Back to home
          </a>
          <form className="login-card" onSubmit={onLogin}>
            <div className="mobile-brand">
              <BrandMark />
            </div>
            <div className="eyebrow">WELCOME BACK</div>
            <h2>Sign in to your account</h2>
            <p>Enter your credentials to access your workspace.</p>
            <label className="form-label">
              Work email
              <input
                name="email"
                required
                type="email"
                placeholder="you@company.com"
                autoComplete="username"
              />
            </label>
            <label className="form-label">
              Password
              <div className="password-input">
                <input
                  name="password"
                  required
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={togglePassword}
                >
                  <Eye size={17} />
                </button>
              </div>
            </label>
            {error && (
              <div className="form-error">
                <AlertTriangle size={16} />
                {error}
              </div>
            )}
            <button className="primary-button sign-in" disabled={pending}>
              {pending ? (
                <>
                  <span className="spinner" /> Signing in...
                </>
              ) : (
                <>
                  Sign in <ChevronRight size={17} />
                </>
              )}
            </button>
            <div className="login-secure">
              <Shield size={15} /> Your connection is secured with end-to-end
              encryption.
            </div>
          </form>
          <div className="login-bottom">
            Need access? Contact your system administrator.
          </div>
        </section>
      </div>
    );
  return (
   <div className="marketing">
  <header className="marketing-nav">
    <BrandMark />
    <a href="/login" className="primary-button small">
      Sign in <ChevronRight size={16} />
    </a>
  </header>

  <main>
    {/* HERO */}
    <section className="hero">
            <div className="hero-copy">
        <div className="eyebrow"><span /> {HERO.eyebrow}</div>
                <h1>
          {HERO.headlineTop}
          <br />
          <em>{HERO.headlineEnd}</em>
        </h1>
        <p>{HERO.sub}</p>
                {(() => {
          const { icon: Icon, label } = HERO.rotating[wordIdx];
          return (
            <div className="hero-ai" aria-live="polite">
              <span className="hero-ai-icon"><Icon size={20} /></span>
              <b key={wordIdx} className="hero-ai-word">{label}</b>
              <span className="hero-ai-dots">
                {HERO.rotating.map((r, i) => (
                  <i key={r.label} className={i === wordIdx ? "on" : ""} />
                ))}
              </span>
            </div>
          );
        })()}
        <div className="hero-actions">
          <a className="primary-button" href={HERO.cta.href}>
            {HERO.cta.label} <ChevronRight size={17} />
          </a>
          <span><i className="online-dot" /> {HERO.note}</span>
        </div>

      </div>

      <div className="hero-visual">
        <div className="visual-orbit orbit-one" />
        <div className="visual-orbit orbit-two" />
        <div className="visual-grid" />
        <div className="visual-center">
          <div className="visual-shield"><Shield size={48} /><span /></div>
          <div className="visual-ring ring-a" />
          <div className="visual-ring ring-b" />
          <div className="scan-line" />
        </div>
                {HERO.floats.map(({ icon: Icon, title, sub, img }, i) => (
          <div className={`float-card fc-${i + 1}`} key={title}>
            <img src={img} alt="" loading="lazy" />
            <div>
              <b><Icon size={13} /> {title}</b>
              <small>{sub}</small>
            </div>
            <span className="live-dot" />
          </div>
        ))}
      </div>
    </section>

    {/* FEATURES */}
    <section className="features-section">
      <div className="section-heading">
        <div>
          <div className="eyebrow">ONE PLATFORM. EVERY ANGLE.</div>
          <h2>More than monitoring.</h2>
        </div>
        <p>Turn your existing CCTV into an intelligent security operation.</p>
      </div>

      <div className="feature-grid">
        {features.map(({ icon: Icon, title, text, img }, i) => (
          <div className="feature-card" key={title}>
            <div className="feature-img">
              <img src={img} alt={title} loading="lazy" />
              <span className="feature-number">0{i + 1}</span>
            </div>
            <div className="feature-body">
              <div className="feature-icon"><Icon size={20} /></div>
              <h3>{title}</h3>
              <p>{text}</p>
              <ChevronRight size={16} className="feature-arrow" />
            </div>
          </div>
        ))}
      </div>
    </section>

    {/* USE CASES */}
    <section className="usecase-section">
      <div className="section-heading">
        <div>
          <div className="eyebrow">BUILT FOR REAL PLACES</div>
          <h2>One system, many uses.</h2>
        </div>
        <p>From race tracks to residential gates, the same intelligence adapts to your need.</p>
      </div>

      <div className="usecase-grid">
        {useCases.map(({ icon: Icon, title, text, img }) => (
          <div className="usecase-card" key={title} style={{ backgroundImage: `url(${img})` }}>
            <div className="usecase-overlay">
              <div className="feature-icon"><Icon size={20} /></div>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
          </div>
        ))}
      </div>
    </section>

    {/* HOW IT WORKS */}
    <section className="how-section">
      <div className="section-heading">
        <div>
          <div className="eyebrow">FROM CAMERA TO CLARITY</div>
          <h2>Security, in sync.</h2>
        </div>
        <p>A clear chain of intelligence, from the first frame to the final report.</p>
      </div>
      <div className="steps">
        {[
          ["Connect CCTV", "Link your RTSP cameras"],
          ["AI detects", "Faces, plates and animals"],
          ["Check registry", "Match known people and vehicles"],
          ["Get alerted", "Respond with context"],
          ["See reports", "Track activity over time"],
        ].map(([name, desc], i) => (
          <div className="step" key={name}>
            <div className="step-node">{String(i + 1).padStart(2, "0")}</div>
            <strong>{name}</strong>
            <span>{desc}</span>
            {i < 4 && <div className="step-line" />}
          </div>
        ))}
      </div>
    </section>
  </main>

  <footer className="marketing-footer">
    <BrandMark />
    <span>© 2025 IDSID EyeGurd AI. Built for a safer tomorrow.</span>
    <a href="/login">Sign in <ChevronRight size={14} /></a>
  </footer>
</div>
  );
}

function Dashboard({
  count,
  onAlert,
  user,
}: {
  count: number;
  onAlert: () => void;
  user: User | null;
}) {
  const today = new Date().toISOString().slice(0, 10),
    tz = -new Date().getTimezoneOffset();
  const dash = useResource<Dashboard>(`/dashboard?tz=${tz}`, 5000),
    range = useResource<
      Array<{
        date: string;
        authorized_faces: number;
        unauthorized_faces: number;
        animals: number;
        authorized_vehicles: number;
        unauthorized_vehicles: number;
        alerts: number;
      }>
    >(`/reports/range?end=${today}&days=7&tz=${tz}`, 30000),
    face = useResource<ApiResult<any>>(
      "/detections/faces?limit=5&offset=0",
      5000,
    ),
    vehicle = useResource<ApiResult<any>>(
      "/detections/vehicles?limit=5&offset=0",
      5000,
    ),
    [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date()); const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const d = dash.data,
    feeds = useMemo(
      () =>
        [
          ...(face.data?.items || []).map((v) => ({
            ...v,
            type: v.animal
              ? "Animal detected"
              : v.person_name || "Face detection",
            id: `f-${v.id}`,
          })),
          ...(vehicle.data?.items || []).map((v) => ({
            ...v,
            type: v.plate || "Vehicle detected",
            id: `v-${v.id}`,
          })),
        ]
          .sort((a, b) => new Date(b.at).valueOf() - new Date(a.at).valueOf())
          .slice(0, 5),
      [face.data, vehicle.data],
    );
  const cards = [
    {
      label: "Known faces today",
      value: d?.today.authorized_faces,
      icon: Fingerprint,
      tone: "green",
      note: "Authorized detections",
    },
    {
      label: "Unknown faces today",
      value: d?.today.unauthorized_faces,
      icon: Eye,
      tone: "orange",
      note: "Require attention",
    },
    {
      label: "Vehicles today",
      value: d
        ? d.today.authorized_vehicles + d.today.unauthorized_vehicles
        : undefined,
      icon: CarFront,
      tone: "blue",
      note: d
        ? `${d.today.authorized_vehicles} authorized · ${d.today.unauthorized_vehicles} unknown`
        : "Authorized and unknown",
    },
    {
      label: "Animals detected",
      value: d?.today.animals,
      icon: Activity,
      tone: "purple",
      note: "Today across cameras",
    },
    {
      label: "Active alerts",
      value: count,
      icon: ShieldAlert,
      tone: "red",
      note: "Awaiting review",
    },
    {
      label: "Cameras online",
      value: d ? `${d.cameras_online}/${d.cameras_total}` : undefined,
      icon: Camera,
      tone: "navy",
      note: d
        ? `${d.cameras_total - d.cameras_online} offline`
        : "Checking connection",
    },
  ];
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            SECURITY OVERVIEW <span className="heading-dot" />
          </div>
          <h1>IDSID EyeGurd AI &amp; Security Command Center</h1>
          <p>Here&apos;s what&apos;s happening across your security network.</p>
        </div>
        <div className="heading-right">
          <span className="live-pill">
            <i className={dash.error ? "" : "live-dot"} />{" "}
            {dash.error
              ? "API unavailable"
              : dash.loading
                ? "Connecting to API"
                : "Live operations"}
          </span>
          <div className="clock">
            <Clock3 size={15} />
            {now?.toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            })}
          </div>
        </div>
      </div>
      <div className="quick-actions">
        <span>QUICK ACTIONS</span>
        <a className="quick-button" href="/live">
          <Video size={16} /> Live camera
        </a>
        <a className="quick-button" href="/faces">
          <Plus size={16} /> Register face
        </a>
        <a className="quick-button" href="/live">
          <Download size={16} /> Save evidence
        </a>
        <button className="quick-button quick-alert" onClick={onAlert}>
          <Bell size={16} /> Alerts <b>{count}</b>
        </button>
      </div>
      {count > 0 && (
        <div className="alert-banner">
          <div className="alert-symbol">
            <AlertTriangle size={19} />
          </div>
          <div>
            <strong>
              Unauthorized alert{count !== 1 ? "s" : ""} require your attention
            </strong>
            <span>
              {count} new event{count !== 1 ? "s" : ""} detected across your
              camera network.
            </span>
          </div>
          <button onClick={onAlert}>
            Review alerts <ChevronRight size={16} />
          </button>
          <button
            className="banner-close"
            aria-label="Dismiss"
            onClick={onAlert}
          >
            <X size={17} />
          </button>
        </div>
      )}
      <div className="stat-grid">
        {cards.map(({ label, value, icon: Icon, tone, note }) => (
          <div className="stat-card" key={label}>
            <div className="stat-top">
              <span>{label}</span>
              <span className={`stat-icon ${tone}`}>
                <Icon size={18} />
              </span>
            </div>
            <strong className="stat-value">
              {value === undefined ? <span className="skeleton" /> : value}
            </strong>
            <span className="stat-note">{note}</span>
          </div>
        ))}
      </div>
      <div className="dashboard-grid">
        <section className="panel chart-panel">
          <div className="panel-head">
            <div>
              <h2>Detection activity</h2>
              <p>Activity across all cameras</p>
            </div>
            <span className="select-period">
              Last 7 days <ChevronDown size={14} />
            </span>
          </div>
          <div className="chart-legend">
            <span>
              <i className="legend-green" /> Authorized
            </span>
            <span>
              <i className="legend-red" /> Unauthorized
            </span>
            <span className="legend-line" /> Animals
          </div>
          <div className="chart-area">
            <div className="y-labels">
              <span>100</span>
              <span>75</span>
              <span>50</span>
              <span>25</span>
              <span>0</span>
            </div>
            <div className="chart-bars">
              {range.data?.map((r, i) => {
                const total = r.authorized_faces + r.authorized_vehicles,
                  danger = r.unauthorized_faces + r.unauthorized_vehicles;
                return (
                  <div className="bar-group" key={r.date}>
                    <div className="bars">
                      <div
                        className="bar-green"
                        style={{
                          height: `${Math.max(3, Math.min(96, total * 4))}%`,
                        }}
                      />
                      <div
                        className="bar-red"
                        style={{
                          height: `${Math.max(3, Math.min(96, danger * 6))}%`,
                        }}
                      />
                    </div>
                    <span>
                      {new Date(`${r.date}T12:00:00`).toLocaleDateString(
                        undefined,
                        { weekday: "short" },
                      )}
                    </span>
                  </div>
                );
              })}
              {!range.data?.length && !range.loading && (
                <div className="chart-empty">
                  {range.error
                    ? "Unable to load activity data"
                    : "No activity data for this period"}
                </div>
              )}
              {range.loading && (
                <div className="chart-empty">Loading activity…</div>
              )}
            </div>
          </div>
          <div className="chart-footer">
            <span>
              <span className="trend">↗</span> Activity updates in real time
            </span>
            <a href="/reports">
              View reports <ChevronRight size={14} />
            </a>
          </div>
        </section>
        
      </div>
      <section className="panel activity-panel">
        <div className="panel-head">
          <div>
            <h2>Recent detections</h2>
            <p>The latest activity from your network</p>
          </div>
          <a className="view-all" href="/detections">
            View detection log <ChevronRight size={15} />
          </a>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>DETECTION</th>
                <th>TYPE</th>
                <th>CAMERA</th>
                <th>STATUS</th>
                <th>TIME</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {feeds.map((v) => (
                <tr key={v.id}>
                  <td>
                    <span className="detection-cell">
                      <span className="person-thumb">
                        <Eye size={15} />
                      </span>
                      <strong>
                        {v.type || v.person_name || v.plate || "Detection"}
                      </strong>
                    </span>
                  </td>
                  <td>
                    <span className="type-chip">
                      {v.kind ||
                        (v.plate ? "Vehicle" : v.animal ? "Animal" : "Face")}
                    </span>
                  </td>
                  <td>Camera {v.camera_id}</td>
                  <td>
                    <span
                      className={`status-chip ${(v.status || "").toLowerCase() === "authorized" ? "good" : "bad"}`}
                    >
                      <i />
                      {v.status || "Unknown"}
                    </span>
                  </td>
                  <td>{dateTime(v.at)}</td>
                  <td>
                    <MoreHorizontal size={17} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {feeds.length === 0 && (
            <div className="table-empty">
              {face.error && vehicle.error ? (
                <ErrorState
                  message="Unable to load detections from the API."
                  retry={() => {
                    face.retry();
                    vehicle.retry();
                  }}
                />
              ) : (
                <EmptyState
                  text={
                    face.loading || vehicle.loading
                      ? "Loading recent detections…"
                      : "No detections recorded yet."
                  }
                />
              )}
            </div>
          )}
        </div>
      </section>
      <div className="dashboard-note">
        Signed in as {user?.full_name || "Operator"} <span>·</span>{" "}
        <span className="role-tag">{user?.role || "Security team"}</span>
        <a href="/settings">
          Account settings <ChevronRight size={13} />
        </a>
      </div>
    </>
  );
}

function ModulePage({
  pathname,
  query,
  user,
}: {
  pathname: string;
  query: string;
  user: User | null;
}) {
  const module = modules[pathname] || modules["/dashboard"];
  const isLive = pathname === "/live",
    isAlerts = pathname === "/alerts",
    isReport = pathname === "/reports";
  const endpoint = isAlerts
    ? "/alerts?limit=50&offset=0"
    : pathname === "/faces"
      ? `/persons?q=${encodeURIComponent(query)}`
      : pathname === "/vehicles"
        ? `/vehicles?q=${encodeURIComponent(query)}`
        : module.endpoint;
  const resource = useResource<any>(endpoint, isAlerts ? 5000 : 0);
  const rows =
    resource.data?.items ||
    (Array.isArray(resource.data) ? resource.data : null);
  const [searchText, setSearchText] = useState(""),
    [liveState, setLiveState] = useState<any>(null),
    [scan, setScan] = useState(false),
    [file, setFile] = useState<File | null>(null),
    [busy, setBusy] = useState(false),
    [formError, setFormError] = useState("");
  useEffect(() => {
    if (!isLive) return;
    let active = true;
    const poll = async () => {
      try {
        const res = await fetch("/live/api/state");
        if (res.ok && active) setLiveState(await res.json());
      } catch {
        if (active) setLiveState(null);
      }
    };
    void poll();
    const timer = window.setInterval(poll, 600);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [isLive]);
  const doAction = async (url: string, method: string, body?: unknown) => {
    setBusy(true);
    setFormError("");
    try {
      await api(url, { method, body: body ? JSON.stringify(body) : undefined });
      resource.retry();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : "Action failed.");
    } finally {
      setBusy(false);
    }
  };
  const counts = resource.data?.total ?? rows?.length ?? 0;
  return (
    <>
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            SECURITY WORKSPACE <span className="heading-dot" />
          </div>
          <h1>{module.title}</h1>
          <p>{module.desc}</p>
        </div>
        <div className="heading-right">
          <span className="live-pill">
            <i className="live-dot" />{" "}
            {isLive ? "Engine status" : "Connected workspace"}
          </span>
        </div>
      </div>
      {isLive ? (
        <div className="live-layout">
          <section className="panel live-video">
            <div className="panel-head">
              <div>
                <h2>Camera feed</h2>
                <p>{liveState?.status || "Connecting to live engine…"}</p>
              </div>
              <span className="live-pill">
                <i className="live-dot" /> LIVE
              </span>
            </div>
            <div className="video-frame">
              <div className="video-grid" />
              <div className="video-icon">
                <Video size={42} />
                <span>Live camera feed</span>
              </div>
              {liveState?.scan && <div className="scan-beam" />}
              <div className="camera-timestamp">
                {new Date().toLocaleTimeString()}
              </div>
            </div>
            <div className="video-controls">
              <button
                className="primary-button"
                onClick={async () => {
                  try {
                    await fetch("/live/camera", { method: "POST" });
                  } catch {}
                }}
              >
                <Video size={16} /> Live camera
              </button>
              <button
                className="outline-button"
                onClick={async () => {
                  try {
                    await fetch("/live/save", { method: "POST" });
                    setFormError("Evidence save requested.");
                  } catch {
                    setFormError("Unable to save evidence.");
                  }
                }}
              >
                <Download size={16} /> Save evidence
              </button>
              <span className="engine-indicator">
                <i className="online-dot" />{" "}
                {liveState?.status || "Engine connecting"}
              </span>
            </div>
          </section>
          <div className="live-side">
            <section className="panel plate-panel">
              <div className="panel-head">
                <div>
                  <h2>Latest plate read</h2>
                  <p>Live engine recognition</p>
                </div>
                <CarFront size={18} />
              </div>
              <div className="plate-number">
                {liveState?.plate?.text || "— — — — — —"}
              </div>
              <div className="plate-meta">
                <span>Confidence</span>
                <b>
                  {liveState?.plate?.conf
                    ? `${Math.round(liveState.plate.conf * 100)}%`
                    : "Waiting for detection"}
                </b>
              </div>
            </section>
            <section className="panel upload-panel">
              <div className="panel-head">
                <div>
                  <h2>Scan a file</h2>
                  <p>Upload an image or video for analysis</p>
                </div>
              </div>
              <label className="upload-area">
                <Download size={20} />
                <strong>{file?.name || "Choose an image or video"}</strong>
                <span>JPG, PNG, MP4, AVI</span>
                <input
                  type="file"
                  accept="image/*,video/*"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                />
              </label>
              <button
                disabled={!file || busy}
                className="primary-button upload-button"
                onClick={async () => {
                  if (!file) return;
                  const body = await file.arrayBuffer();
                  try {
                    const res = await fetch(
                      `/live/upload?name=${encodeURIComponent(file.name)}`,
                      { method: "POST", body },
                    );
                    setScan(res.ok);
                  } catch {
                    setFormError("Live engine is unavailable.");
                  }
                }}
              >
                Scan file <ChevronRight size={16} />
              </button>
            </section>
            <section className="panel register-panel">
              <div className="panel-head">
                <div>
                  <h2>Enroll a face</h2>
                  <p>Register from the live camera</p>
                </div>
                <Fingerprint size={18} />
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const fd = new FormData(e.currentTarget);
                  try {
                    const res = await fetch(
                      `/live/faces/register?name=${encodeURIComponent(String(fd.get("name")))}&`,
                      { method: "POST" },
                    );
                    if (!res.ok)
                      setFormError("Unable to start face enrollment.");
                  } catch {
                    setFormError("Live engine is unavailable.");
                  }
                }}
              >
                <input name="name" placeholder="Full name" required />
                <button className="outline-button" type="submit">
                  <Plus size={15} /> Register
                </button>
              </form>
              <span className="muted-small">
                {liveState?.msg?.at?.(-1)?.text ||
                  "Enrollment progress will appear here."}
              </span>
            </section>
          </div>
          <section className="panel activity-panel">
            <div className="panel-head">
              <div>
                <h2>Live detection feed</h2>
                <p>Events from the AI engine</p>
              </div>
              <span className="live-pill">
                <i className="live-dot" /> Updating
              </span>
            </div>
            {liveState?.events?.length ? (
              liveState.events.slice(0, 8).map((ev: any) => (
                <div className="live-event" key={ev.id}>
                  <span className="event-icon">
                    <Activity size={16} />
                  </span>
                  <div>
                    <strong>{ev.label || ev.kind}</strong>
                    <span>{ev.text}</span>
                  </div>
                  <time>{ev.time}</time>
                </div>
              ))
            ) : (
              <EmptyState text="No live detections available from the engine." />
            )}
          </section>
        </div>
      ) : (
        <>
          {isAlerts && (
            <div className="quick-actions alert-tabs">
              <span>FILTER BY STATUS</span>
              {["New", "Acknowledged", "Resolved"].map((s) => (
                <button
                  key={s}
                  className="quick-button"
                  onClick={() => setSearchText(s)}
                >
                  {s}
                  {s === "New" ? ` (${resource.data?.total ?? "—"})` : ""}
                </button>
              ))}
            </div>
          )}
          {(pathname === "/faces" ||
            pathname === "/vehicles" ||
            pathname === "/detections" ||
            pathname === "/trace" ||
            pathname === "/reports" ||
            pathname === "/cameras" ||
            pathname === "/users") && (
            <div className="quick-actions resource-controls">
              <label className="searchbox">
                <Search size={16} />
                <input
                  placeholder={
                    pathname === "/vehicles" || pathname === "/trace"
                      ? "Search by plate..."
                      : "Search records..."
                  }
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                />
              </label>
              {isReport && (
                <input
                  aria-label="Report date"
                  className="date-field"
                  type="date"
                  defaultValue={new Date().toISOString().slice(0, 10)}
                />
              )}
              <button
                className="outline-button"
                onClick={() => resource.retry()}
              >
                <Activity size={15} /> Refresh
              </button>
              {["/faces", "/vehicles", "/cameras", "/users"].includes(
                pathname,
              ) &&
                user?.role?.toLowerCase() !== "viewer" && (
                  <button
                    className="primary-button"
                    onClick={() =>
                      setFormError(
                        "Add and edit forms require an active API connection.",
                      )
                    }
                  >
                    <Plus size={16} /> Add new
                  </button>
                )}
            </div>
          )}
          {formError && (
            <div className="inline-error">
              <AlertTriangle size={16} />
              {formError}
              <button onClick={() => setFormError("")} aria-label="Dismiss">
                <X size={15} />
              </button>
            </div>
          )}
          {resource.error ? (
            <ErrorState message={resource.error} retry={resource.retry} />
          ) : resource.loading ? (
            <div className="panel loading-panel">
              <div className="skeleton-line" />
              <div className="skeleton-line short" />
              <div className="skeleton-line" />
            </div>
          ) : rows ? (
            <section className="panel resource-panel">
              <div className="panel-head">
                <div>
                  <h2>{module.title}</h2>
                  <p>
                    {counts} record{counts === 1 ? "" : "s"} returned by the API
                  </p>
                </div>
                <span className="count-pill">{counts} total</span>
              </div>
              {rows.length === 0 ? (
                <EmptyState text="No records found. Data will appear when the API returns records." />
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        {Object.keys(rows[0])
                          .slice(0, 7)
                          .map((key) => (
                            <th key={key}>
                              {key.replaceAll("_", " ").toUpperCase()}
                            </th>
                          ))}
                        <th>ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows
                        .filter(
                          (row: any) =>
                            !searchText ||
                            JSON.stringify(row)
                              .toLowerCase()
                              .includes(searchText.toLowerCase()),
                        )
                        .map((row: any, i: number) => (
                          <tr key={row.id || i}>
                            {Object.keys(rows[0])
                              .slice(0, 7)
                              .map((key) => (
                                <td key={key}>
                                  {key.includes("_at") ||
                                  key === "at" ||
                                  key === "last_seen"
                                    ? dateTime(row[key])
                                    : typeof row[key] === "boolean"
                                      ? row[key]
                                        ? "Active"
                                        : "Inactive"
                                      : row[key] === null ||
                                          row[key] === undefined
                                        ? "—"
                                        : String(row[key])}
                                </td>
                              ))}
                            <td>
                              <button
                                className="icon-button row-action"
                                aria-label="More actions"
                              >
                                <MoreHorizontal size={17} />
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="pagination">
                <span>
                  Showing {rows.length} of {counts} records
                </span>
                <div>
                  <button aria-label="Previous page" disabled>
                    <ChevronLeft size={16} />
                  </button>
                  <span>1</span>
                  <button aria-label="Next page" disabled>
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>
            </section>
          ) : (
            <section className="panel resource-panel">
              <div className="panel-head">
                <div>
                  <h2>{module.title}</h2>
                  <p>Live data from your configured API</p>
                </div>
                <span className="count-pill">API</span>
              </div>
              <EmptyState text="The API returned no records for this resource." />
            </section>
          )}
          <div className="api-footnote">
            <span>
              <i className="online-dot" /> Data served by the connected API
            </span>
            <span>Times shown in your local timezone</span>
          </div>
        </>
      )}
    </>
  );
}
function ErrorState({
  message,
  retry,
}: {
  message: string;
  retry: () => void;
}) {
  return (
    <div className="error-state">
      <span className="error-icon">
        <AlertTriangle size={19} />
      </span>
      <div>
        <strong>We couldn&apos;t load this data</strong>
        <span>{message}</span>
      </div>
      <button className="outline-button" onClick={retry}>
        Retry
      </button>
    </div>
  );
}
function EmptyState({ text }: { text: string }) {
  return (
    <div className="empty-state">
      <span>
        <CircleHelp size={22} />
      </span>
      <strong>Nothing to show yet</strong>
      <p>{text}</p>
    </div>
  );
}
