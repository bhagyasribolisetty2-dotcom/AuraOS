
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  UserRound,
  Mail,
  GraduationCap,
  Save,
  LogOut,
  LoaderCircle,
} from "lucide-react";

import { doc, getDoc, setDoc } from "firebase/firestore";
import { updateProfile } from "firebase/auth";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { db } from "../services/firebase";
import { getAuthError } from "../services/authErrors";

export default function Profile() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [college, setCollege] = useState("");
  const [course, setCourse] = useState("");
  const [semester, setSemester] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) return;

    let active = true;

    async function loadProfile() {
      try {
        const snapshot = await getDoc(
          doc(db, "users", user!.uid)
        );

        if (!active) return;

        const data = snapshot.data();

        setName(data?.name || user?.displayName || "");
        setCollege(data?.college || "");
        setCourse(data?.course || "");
        setSemester(data?.semester || "");
      } catch (err) {
        if (active) setError(getAuthError(err));
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadProfile();

    return () => {
      active = false;
    };
  }, [user]);

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!user) return;

    setBusy(true);
    setMessage("");
    setError("");

    try {
      await updateProfile(user, {
        displayName: name.trim(),
      });

      await setDoc(
        doc(db, "users", user.uid),
        {
          name: name.trim(),
          college: college.trim(),
          course: course.trim(),
          semester,
        },
        { merge: true }
      );

      setMessage("Profile updated successfully.");
    } catch (err) {
      setError(getAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    setBusy(true);
    setError("");

    try {
      await logout();
      navigate("/login", { replace: true });
    } catch (err) {
      setError(getAuthError(err));
    } finally {
      setBusy(false);
    }
  }

  if (!user) return null;

  return (
    <div className="profile-page">
      <div className="page-heading">
        <p className="eyebrow">PERSONAL ACCOUNT</p>
        <h1>My Profile</h1>
        <p>Manage your personal and academic information.</p>
      </div>

      <section className="dashboard-panel profile-header">
        <div className="profile-avatar">
          {user.photoURL ? (
            <img src={user.photoURL} alt="Profile" />
          ) : (
            <UserRound size={38} />
          )}
        </div>

        <div>
          <h2>{name || user.displayName || "Student"}</h2>
          <p>{user.email}</p>
          <span className="profile-role">Student account</span>
        </div>
      </section>

      <section className="dashboard-panel">
        <div className="panel-header">
          <div>
            <h2>Personal Information</h2>
            <p>Customize your student profile.</p>
          </div>
          <GraduationCap size={24} />
        </div>

        {error && (
          <div className="auth-error" role="alert">{error}</div>
        )}

        {message && (
          <div className="profile-success" role="status">
            {message}
          </div>
        )}

        {loading ? (
          <LoaderCircle className="loading-spinner" />
        ) : (
          <form className="profile-form" onSubmit={handleSave}>
            <div className="auth-field">
              <label htmlFor="profile-name">Full Name</label>
              <input
                id="profile-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="auth-field">
              <label htmlFor="profile-email">Email Address</label>
              <div className="auth-input-wrapper">
                <Mail size={18} />
                <input
                  id="profile-email"
                  value={user.email || ""}
                  disabled
                />
              </div>
            </div>

            <div className="auth-field">
              <label htmlFor="profile-college">College / University</label>
              <input
                id="profile-college"
                value={college}
                onChange={(e) => setCollege(e.target.value)}
                placeholder="Enter your college name"
              />
            </div>

            <div className="auth-field">
              <label htmlFor="profile-course">Course</label>
              <input
                id="profile-course"
                value={course}
                onChange={(e) => setCourse(e.target.value)}
                placeholder="Example: B.Tech CSE"
              />
            </div>

            <div className="auth-field">
              <label htmlFor="profile-semester">Semester</label>
              <select
                id="profile-semester"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
              >
                <option value="">Select semester</option>

                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i + 1} value={String(i + 1)}>
                    Semester {i + 1}
                  </option>
                ))}
              </select>
            </div>

            <button
              className="primary-button"
              type="submit"
              disabled={busy}
            >
              <Save size={18} />
              {busy ? "Please wait..." : "Save Profile"}
            </button>
          </form>
        )}
      </section>

      <section className="dashboard-panel">
        <div className="panel-header">
          <div>
            <h2>Account Session</h2>
            <p>Securely sign out of your workspace.</p>
          </div>
        </div>

        <button
          className="logout-button"
          onClick={handleLogout}
          disabled={busy}
        >
          <LogOut size={18} />
          Logout
        </button>
      </section>
    </div>
  );
}
