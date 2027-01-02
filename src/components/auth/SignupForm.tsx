import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import Field from "./Field";

export default function SignupForm({ onSwitch }: { onSwitch: () => void }) {
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [confirm, setConfirm] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (username.trim().length < 2) {
      setError("Username must be at least 2 characters");
      return;
    }
    if (!/^[a-zA-Z0-9_]+$/.test(username.trim())) {
      setError("Username can only contain letters, numbers, and underscores");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }
    setLoading(true);
    const { error, confirm } = await signUp(email, password, username);
    setLoading(false);
    if (error) {
      setError(error.message);
    } else if (confirm) {
      setConfirm(true);
    } else {
      navigate("/home");
    }
  }

  if (confirm)
    return (
      <p role="status">
        Check your email to confirm your account, then{" "}
        <button
          type="button"
          onClick={onSwitch}
          className="btn-link btn-link-strong"
        >
          sign in
        </button>
        .
      </p>
    );

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <Field
        label="Email"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
        autoComplete="email"
      />
      <Field
        label="Username"
        hint="Letters, numbers and underscores only"
        type="text"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        required
        maxLength={30}
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
      />
      <Field
        label="Password"
        hint="At least 6 characters"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
        minLength={6}
        autoComplete="new-password"
      />
      {error && (
        <p role="alert" className="error-note">
          {error}
        </p>
      )}
      <button type="submit" className="btn-primary" disabled={loading}>
        {loading ? "Creating account…" : "Create account"}
      </button>
      <p className="text-muted">
        Already have an account?{" "}
        <button
          type="button"
          onClick={onSwitch}
          className="btn-link btn-link-strong"
        >
          Sign in
        </button>
      </p>
    </form>
  );
}
