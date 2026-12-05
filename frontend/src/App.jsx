
import { useState } from "react";
import Auth from "./components/Auth";
import Dashboard from "./components/Dashboard";
import Clients from "./components/Clients";
import Projects from "./components/Projects";
import Tasks from "./components/Tasks";
import TimeTracking from "./components/TimeTracking";
import Invoices from "./components/Invoices";
import "./App.css";

function App() {
  const [user, setUser] = useState(() => {
    const savedUser = localStorage.getItem("user");
    const token = localStorage.getItem("token");

    if (savedUser && token) {
      try {
        return JSON.parse(savedUser);
      } catch {
        localStorage.removeItem("user");
        localStorage.removeItem("token");
      }
    }

    return null;
  });

  const [activePage, setActivePage] = useState("Dashboard");

  const handleLogin = (userData) => {
    setUser(userData);
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    setActivePage("Dashboard");
  };

  if (!user) {
    return <Auth onLogin={handleLogin} />;
  }

  const menuItems = [
    "Dashboard",
    "Clients",
    "Projects",
    "Tasks",
    "Time Tracking",
    "Invoices",
  ];

  return (
    <div className="app">
      <aside className="sidebar">
        <h2 className="logo">FreelanceFlow</h2>
        <p className="menu-label">WORKSPACE</p>

        <nav>
          {menuItems.map((item) => (
            <a
              key={item}
              href="#"
              className={activePage === item ? "active" : ""}
              onClick={(e) => {
                e.preventDefault();
                setActivePage(item);
              }}
            >
              {item}
            </a>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <p>Settings</p>
          <p>Help and Support</p>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div>
            <h3>{activePage}</h3>
            <p>
              {activePage === "Dashboard"
                ? "Welcome back! Here's your workspace overview."
                : `Manage your ${activePage.toLowerCase()}.`}
            </p>
          </div>

          <div className="profile">
            <div className="avatar">
              {user.name?.charAt(0).toUpperCase() || "U"}
            </div>

            <span>{user.name || "My Account"}</span>

            <button className="logout-btn" onClick={handleLogout}>
              Logout
            </button>
          </div>
        </header>

        {activePage === "Dashboard" && <Dashboard />}
        {activePage === "Clients" && <Clients />}
        {activePage === "Projects" && <Projects />}
        {activePage === "Tasks" && <Tasks />}
        {activePage === "Time Tracking" && <TimeTracking />}
        {activePage === "Invoices" && <Invoices />}

      </main>
    </div>
  );
}

export default App;
