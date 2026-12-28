
import { useState } from "react";
import type { FormEvent } from "react";

import {
  Mail,
  LockKeyhole,
  Eye,
  EyeOff,
  ArrowRight,
  LoaderCircle,
  AlertCircle,
} from "lucide-react";

import { Link, useNavigate } from "react-router-dom";

import AuthLayout from "../components/AuthLayout";
import { useAuth } from "../context/AuthContext";
import { getAuthError } from "../services/authErrors";

export default function Login() {
  const { login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    setError("");
    setBusy(true);

    try {
      await login(email.trim(), password);
      navigate("/", { replace: true });
    } catch (err) {
      setError(getAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogleLogin() {
    setError("");
    setBusy(true);

    try {
      await loginWithGoogle();
      navigate("/", { replace: true });
    } catch (err) {
      setError(getAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Welcome back."
      description="Sign in to your personal workspace."
    >
      {error && (
        <div className="auth-error" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <form className="auth-form" onSubmit={handleLogin}>
        <div className="auth-field">
          <label htmlFor="login-email">
            Email address
          </label>

          <div className="auth-input-wrapper">
            <Mail size={19} />

            <input
              id="login-email"
              type="email"
              placeholder="Enter your email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>
        </div>

        <div className="auth-field">
          <label htmlFor="login-password">
            Password
          </label>

          <div className="auth-input-wrapper">
            <LockKeyhole size={19} />

            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />

            <button
              type="button"
              className="password-toggle"
              aria-label={showPassword ? "Hide password" : "Show password"}
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? (
                <EyeOff size={19} />
              ) : (
                <Eye size={19} />
              )}
            </button>
          </div>
        </div>

        <div className="forgot-password-row">
          <Link to="/forgot-password">
            Forgot password?
          </Link>
        </div>

        <button
          type="submit"
          className="auth-submit-button"
          disabled={busy}
        >
          {busy ? (
            <>
              <LoaderCircle
                size={20}
                className="loading-spinner"
              />
              Signing in...
            </>
          ) : (
            <>
              Sign In
              <ArrowRight size={19} />
            </>
          )}
        </button>
      </form>

      <div className="auth-divider">
        <span></span>
        <p>OR CONTINUE WITH</p>
        <span></span>
      </div>

      <button
        type="button"
        className="google-button"
        onClick={handleGoogleLogin}
        disabled={busy}
      >
        <span className="google-icon">G</span>
        Continue with Google
      </button>

      <p className="auth-switch">
        Don't have an account?{" "}
        <Link to="/register">Sign up</Link>
      </p>
    </AuthLayout>
  );
}
