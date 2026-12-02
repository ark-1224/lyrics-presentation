import { useState } from "react";
import type { FormEvent } from "react";
import { ApiError, api } from "./api";
import { Logo } from "./Logo";

/** Shown only when the server has APP_PASSWORD set and this browser has no valid session. */
export function Login({ onSuccess }: { onSuccess: () => void }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.login(password);
      onSuccess();
    } catch (err) {
      setError(err instanceof ApiError && err.status === 401 ? "That password isn't right. Try again." : err instanceof Error ? err.message : "Login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login">
      <form onSubmit={submit}>
        <Logo className="login-logo" />
        <div className="login-text">
          <h1>Lyric Presenter</h1>
          <p>Enter the shared password to open the control panel.</p>
        </div>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
            autoComplete="current-password"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "login-error" : undefined}
          />
        </label>
        {error && (
          <p id="login-error" role="alert" className="error">
            {error}
          </p>
        )}
        <button type="submit" className="primary lg" disabled={busy || !password}>
          Sign in
        </button>
      </form>
    </main>
  );
}
