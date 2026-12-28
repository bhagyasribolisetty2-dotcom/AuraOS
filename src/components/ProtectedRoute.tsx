
import {
  Navigate,
  Outlet,
  useLocation,
} from "react-router-dom";

import { Layers3, LoaderCircle } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="auth-loading">
        <div className="auth-loading-logo">
          <Layers3 size={36} />
        </div>

        <h1>AuraOS.</h1>

        <LoaderCircle
          size={25}
          className="loading-spinner"
        />

        <p>Preparing your workspace...</p>
      </div>
    );
  }

  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: location.pathname }}
      />
    );
  }

  return <Outlet />;
}
