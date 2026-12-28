
import { useState } from "react";
import type { FormEvent } from "react";

import {
  Mail,
  ArrowLeft,
  LoaderCircle,
  AlertCircle,
  CheckCircle2,
  Send,
} from "lucide-react";

import { Link } from "react-router-dom";

import AuthLayout from "../components/AuthLayout";
import { useAuth } from "../context/AuthContext";
import { getAuthError } from "../services/authErrors";

export default function ForgotPassword() {
  const { resetPassword } = useAuth();

  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function handleReset(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError("");
    setBusy(true);

    try {
      await resetPassword(email.trim());
      setSuccess(true);
    } catch (err) {
      if (
        typeof err === "object" &&
        err !== null &&
        "code" in err &&
        err.code === "auth/user-not-found"
      ) {
        setSuccess(true);
      } else {
        setError(getAuthError(err));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Reset password."
      description="Enter your email to recover your account."
    >
      {success ? (
        <div className="reset-success">
          <div className="reset-success-icon">
            <CheckCircle2 size={45} />
          </div>

          <h3>Check your email</h3>

          <p>
            If an account exists for this email,
            you will receive a password reset link.
            Please check your inbox and spam folder.
          </p>

          <Link
            to="/login"
            className="auth-submit-button"
          >
            <ArrowLeft size={19} />
            Back to Login
          </Link>
        </div>
      ) : (
        <>
          {error && (
            <div className="auth-error" role="alert">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          <form
            className="auth-form"
            onSubmit={handleReset}
          >
            <div className="auth-field">
              <label htmlFor="reset-email">
                Email address
              </label>

              <div className="auth-input-wrapper">
                <Mail size={19} />

                <input
                  id="reset-email"
                  type="email"
                  placeholder="Enter your registered email"
                  autoComplete="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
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
                  Sending...
                </>
              ) : (
                <>
                  Send Reset Link
                  <Send size={18} />
                </>
              )}
            </button>
          </form>

          <Link
            to="/login"
            className="auth-back-link"
          >
            <ArrowLeft size={18} />
            Back to Login
          </Link>
        </>
      )}
    </AuthLayout>
  );
}
