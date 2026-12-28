
import { useState } from "react";
import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";

export default function Layout() {
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem("auraos-sidebar") === "true"
  );

  const [mobileOpen, setMobileOpen] = useState(false);

  function toggleSidebar() {
    const next = !collapsed;

    setCollapsed(next);
    localStorage.setItem("auraos-sidebar", String(next));
  }

  return (
    <div className="app-layout">
      {mobileOpen && (
        <button
          className="mobile-overlay"
          aria-label="Close navigation"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <Sidebar
        collapsed={collapsed}
        onToggle={toggleSidebar}
        mobileOpen={mobileOpen}
        onNavigate={() => setMobileOpen(false)}
      />

      <div className="main-layout">
        <Navbar
          onMenuClick={() => setMobileOpen(!mobileOpen)}
        />

        <main className="main-content">
          <Outlet />
        </main>

        <footer className="app-footer">
          <span>AuraOS © 2026</span>
          <span>Learn. Organize. Achieve.</span>
        </footer>
      </div>
    </div>
  );
}
