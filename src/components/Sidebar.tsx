
import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  BookOpen,
  Files,
  GraduationCap,
  Calculator,
  Code2,
  BrainCircuit,
  CalendarDays,
  ListTodo,
  NotebookPen,
  BookHeart,
  ChartNoAxesCombined,
  Bot,
  Settings,
  UserRound,
  PanelLeftClose,
  PanelLeftOpen,
  Layers3,
  Trophy,
} from "lucide-react";

const menuGroups = [
  {
    title: "WORKSPACE",
    items: [
      { name: "Dashboard", path: "/", icon: LayoutDashboard },
      { name: "Today's Planner", path: "/today", icon: CalendarDays },
    ],
  },
  {
    title: "ACADEMICS",
    items: [
      { name: "Subjects", path: "/subjects", icon: BookOpen },
      { name: "Question Papers", path: "/papers", icon: Files },
      { name: "Attendance", path: "/attendance", icon: GraduationCap },
      { name: "SGPA & CGPA", path: "/grades", icon: Calculator },
    ],
  },
  {
    title: "SKILL DEVELOPMENT",
    items: [
      { name: "Programming", path: "/programming", icon: Code2 },
      { name: "DSA & LeetCode", path: "/dsa", icon: BrainCircuit },
      {
  label: "Achievements",
  path: "/achievements",
  icon: Trophy,
},
    ],
  },
  {
    title: "PRODUCTIVITY",
    items: [
      { name: "To-Do List", path: "/tasks", icon: ListTodo },
      { name: "Study Planner", path: "/planner", icon: CalendarDays },
      { name: "Analytics", path: "/analytics", icon: ChartNoAxesCombined },
    ],
  },
  {
    title: "PERSONAL SPACE",
    items: [
      { name: "Personal Notes", path: "/notes", icon: NotebookPen },
      { name: "Personal Diary", path: "/diary", icon: BookHeart },
    ],
  },
  {
    title: "INTELLIGENCE",
    items: [
      { name: "Aura AI", path: "/ai", icon: Bot },
    ],
  },
  {
    title: "ACCOUNT",
    items: [
      { name: "My Profile", path: "/profile", icon: UserRound },
      { name: "Settings", path: "/settings", icon: Settings },
    ],
  },
];

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
  mobileOpen: boolean;
  onNavigate: () => void;
}

export default function Sidebar({
  collapsed,
  onToggle,
  mobileOpen,
  onNavigate,
}: SidebarProps) {
  return (
    <aside
      className={`sidebar ${collapsed ? "collapsed" : ""} ${
        mobileOpen ? "mobile-open" : ""
      }`}
    >
      <div className="sidebar-brand">
        <div className="brand-logo">
          <Layers3 size={25} />
        </div>

        {!collapsed && (
          <div className="brand-text">
            <h2>AuraOS<span>.</span></h2>
            <p>STUDENT OPERATING SYSTEM</p>
          </div>
        )}
      </div>

      <div className="sidebar-navigation">
        {menuGroups.map((group) => (
          <div className="menu-group" key={group.title}>
            {!collapsed && (
              <p className="menu-heading">{group.title}</p>
            )}

            {group.items.map((item) => {
              const Icon = item.icon;

              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === "/"}
                  title={item.name}
                  onClick={onNavigate}
                  className={({ isActive }) =>
                    `nav-item ${isActive ? "active" : ""}`
                  }
                >
                  <Icon size={19} strokeWidth={1.7} />

                  {!collapsed && <span>{item.name}</span>}
                </NavLink>
              );
            })}
          </div>
        ))}
      </div>

      <div className="sidebar-footer">
        <button
          className="collapse-button"
          onClick={onToggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <PanelLeftOpen size={20} />
          ) : (
            <>
              <PanelLeftClose size={20} />
              <span>Collapse sidebar</span>
            </>
          )}
        </button>

        {!collapsed && (
          <p className="version-text">AuraOS · Version 2.0</p>
        )}
      </div>
    </aside>
  );
}
