
import {
  Sun,
  Moon,
  Search,
  Bell,
  Menu,
  UserRound,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useTheme } from "../context/ThemeContext";

interface NavbarProps {
  onMenuClick: () => void;
}

export default function Navbar({ onMenuClick }: NavbarProps) {
  const { theme, toggleTheme } = useTheme();
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  return (
    <header className="navbar">
      <div className="navbar-left">
        <button
          className="icon-button mobile-menu-button"
          onClick={onMenuClick}
          aria-label="Open navigation"
        >
          <Menu size={22} />
        </button>

        <div className="workspace-label">
          <span className="online-dot"></span>
          <span>Personal Workspace</span>
        </div>
      </div>

      <div className="navbar-right">
        <button
          className="icon-button"
          title="Search"
          aria-label="Search"
          onClick={() => {
            setSearchOpen(!searchOpen);
            setNotificationsOpen(false);
          }}
        >
          <Search size={20} />
        </button>

        <button
          className="icon-button"
          onClick={toggleTheme}
          title="Switch theme"
          aria-label="Switch theme"
        >
          {theme === "dark" ? (
            <Sun size={21} />
          ) : (
            <Moon size={21} />
          )}
        </button>

        <button
          className="icon-button"
          title="Notifications"
          aria-label="Notifications"
          onClick={() => {
            setNotificationsOpen(!notificationsOpen);
            setSearchOpen(false);
          }}
        >
          <Bell size={20} />
        </button>

        <div className="navbar-divider"></div>

        <Link
          to="/profile"
          className="profile-button"
          title="My profile"
          aria-label="My profile"
        >
          <UserRound size={20} />
        </Link>
      </div>

      {notificationsOpen && (
        <div className="navbar-popup">
          <h3>Notifications</h3>
          <p>You have no new notifications.</p>
        </div>
      )}

      {searchOpen && (
        <div className="navbar-popup">
          <h3>Workspace Search</h3>
          <p>Global search will be available in a future development phase.</p>
        </div>
      )}
    </header>
  );
}
