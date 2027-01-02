import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../hooks/useAuth";
import { hasGuestDrills } from "../hooks/useDrills";
import LoginForm from "../components/auth/LoginForm";
import SignupForm from "../components/auth/SignupForm";
import Logo from "../components/common/Logo";
import ThemeToggle from "../components/common/ThemeToggle";

export default function AuthPage() {
  const { user, guest, playAsGuest, loading } = useAuth();
  const navigate = useNavigate();
  // A guest who asked to sign in stays here; otherwise they go on playing
  const signingIn = useLocation().state?.signIn === true;
  const [hasDrills] = useState(hasGuestDrills);
  const [mode, setMode] = useState<"login" | "signup">("login");

  useEffect(() => {
    if (!loading && (user || (guest && !signingIn)))
      navigate("/home", { replace: true });
  }, [user, guest, signingIn, loading, navigate]);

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
        <div className="mt-7 border-t border-rule pt-5">
          <button
            type="button"
            className="btn-link btn-link-strong"
            onClick={() => {
              playAsGuest();
              navigate("/home");
            }}
          >
            Play without an account
          </button>
          <p className="mt-2 text-sm text-muted">
            {hasDrills
              ? "The drills in this browser are added to your account when you sign in."
              : "Your drills stay in this browser. An account keeps them on every device."}
          </p>
        </div>
        <p className="mt-8 flex gap-5 text-sm">
          <Link to="/privacy" className="btn-link">
            Privacy policy
          </Link>
          <Link to="/support" className="btn-link">
            Support
          </Link>
        </p>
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
