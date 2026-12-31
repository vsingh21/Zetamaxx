import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import LoginForm from "../components/auth/LoginForm";
import SignupForm from "../components/auth/SignupForm";
import Logo from "../components/common/Logo";
import ThemeToggle from "../components/common/ThemeToggle";

export default function AuthPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "signup">("login");

  useEffect(() => {
    if (!loading && user) navigate("/home", { replace: true });
  }, [user, loading, navigate]);

  if (loading) return null;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex justify-end px-5 py-4 text-sm min-[901px]:px-10">
        <ThemeToggle />
      </header>
      <main className="mx-auto flex w-full max-w-[420px] flex-1 flex-col justify-center px-5 py-6">
        <div className="mb-9">
          <p className="flex items-center gap-4 font-display text-[56px] font-semibold leading-none">
            <Logo size={48} />
            Zetamaxx
          </p>
          <p className="mt-3 text-muted">Arithmetic speed drills, tracked</p>
        </div>
        <h1 className="mb-5 !text-[25px]">
          {mode === "login" ? "Sign in" : "Create account"}
        </h1>
        {mode === "login" ? (
          <LoginForm onSwitch={() => setMode("signup")} />
        ) : (
          <SignupForm onSwitch={() => setMode("login")} />
        )}
      </main>
      <SampleStrip />
    </div>
  );
}

// Seconds per answer in an example drill, drawn the way the app draws yours.
const SAMPLE = [
  1.2, 2, 1.1, 2.8, 1.6, 1.4, 3.6, 1.2, 1.9, 1, 2.3, 5.4, 1.7, 1.3, 2.5, 1.1,
  0.9, 1.8, 3.2, 1.5, 1.2, 2.1, 4.6, 1.3, 1.6, 2.7, 1, 1.4, 2.2, 1.2, 3, 1.7,
];

function SampleStrip() {
  return (
    <div aria-hidden="true" className="flex h-24 items-end gap-0.5 sm:h-32">
      {SAMPLE.map((sec, i) => (
        <span
          key={i}
          className="rounded-t-[3px]"
          style={{
            flexGrow: sec,
            flexBasis: 0,
            height: `${(sec / 5.4) * 100}%`,
            background: sec > 4 ? "var(--slow)" : "var(--mark)",
          }}
        />
      ))}
    </div>
  );
}
