
import { useState } from "react";
import type { FormEvent } from "react";

import {
  UserRound,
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

export default function Register() {
  const { register, loginWithGoogle } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleRegister(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Please enter your name.");
      return;
    }

    if (password.length < 8) {
      setError("Password must contain at least 8 characters.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setBusy(true);

    try {
      await register(
        name.trim(),
        email.trim(),
        password
      );

      navigate("/", { replace: true });
    } catch (err) {
      setError(getAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleGoogleRegister() {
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
      title="Create your account."
      description="Begin your journey with AuraOS."
    >
      {error && (
        <div className="auth-error" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <form
        className="auth-form"
        onSubmit={handleRegister}
      >
        <div className="auth-field">
          <label htmlFor="register-name">
            Full name
          </label>

          <div className="auth-input-wrapper">
            <UserRound size={19} />

            <input
              id="register-name"
              type="text"
              placeholder="Enter your full name"
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              required
            />
          </div>
        </div>

        <div className="auth-field">
          <label htmlFor="register-email">
            Email address
          </label>

          <div className="auth-input-wrapper">
            <Mail size={19} />

            <input
              id="register-email"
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
          <label htmlFor="register-password">
            Password
          </label>

          <div className="auth-input-wrapper">
            <LockKeyhole size={19} />

            <input
              id="register-password"
              type={showPassword ? "text" : "password"}
              placeholder="Create a password"
              autoComplete="new-password"
              value={password}
              minLength={8}
              onChange={(event) => setPassword(event.target.value)}
              required
            />

            <button
              type="button"
              className="password-toggle"
              aria-label={showPassword ? "Hide passwords" : "Show passwords"}
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? (
                <EyeOff size={19} />
              ) : (
                <Eye size={19} />
              )}
            </button>
          </div>

          <p className="auth-field-hint">
            Use at least 8 characters.
          </p>
        </div>

        <div className="auth-field">
          <label htmlFor="confirm-password">
            Confirm password
          </label>

          <div className="auth-input-wrapper">
            <LockKeyhole size={19} />

            <input
              id="confirm-password"
              type={showPassword ? "text" : "password"}
              placeholder="Confirm your password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(event) =>
                setConfirmPassword(event.target.value)
              }
              required
            />
          </div>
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
              Creating account...
            </>
          ) : (
            <>
              Create Account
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
        onClick={handleGoogleRegister}
        disabled={busy}
      >
        <span className="google-icon">G</span>
        Continue with Google
      </button>

      <p className="auth-switch">
        Already have an account?{" "}
        <Link to="/login">Sign in</Link>
      </p>
    </AuthLayout>
  );
}
