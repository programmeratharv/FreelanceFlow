

import { useEffect, useMemo, useState } from "react";
import API from "../api/axios";
import "./Dashboard.css";

function Dashboard() {
  const [clients, setClients] = useState([]);
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [timeEntries, setTimeEntries] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sampleLoading, setSampleLoading] = useState(false);
  const [sampleMessage, setSampleMessage] = useState("");

  // Fetch dashboard data
  const fetchDashboardData = async () => {
    try {
      setError("");

      const results = await Promise.all([
        API.get("/clients"),
        API.get("/projects"),
        API.get("/tasks"),
        API.get("/invoices"),
        API.get("/time"),
      ]);

      setClients(results[0].data);
      setProjects(results[1].data);
      setTasks(results[2].data);
      setInvoices(results[3].data);
      setTimeEntries(results[4].data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load dashboard analytics."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  // Load sample data
  const handleLoadSampleData = async () => {
    try {
      setSampleLoading(true);
      setSampleMessage("");

      const response = await API.post("/sample-data/load");

      setSampleMessage(
        response.data.message || "Sample data loaded successfully!"
      );

      await fetchDashboardData();
    } catch (err) {
      setSampleMessage(
        err.response?.data?.message ||
          "Unable to load sample data."
      );
    } finally {
      setSampleLoading(false);
    }
  };

  const formatCurrency = (amount) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount || 0);

  const formatHours = (seconds) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${hours}h ${minutes}m`;
  };

  const getStatus = (status) =>
    String(status || "").toLowerCase().replace(/\s+/g, "");

  const activeProjects = projects.filter((project) => {
    const status = getStatus(project.status);
    return !["completed", "cancelled", "canceled"].includes(status);
  });

  const completedProjects = projects.filter(
    (project) => getStatus(project.status) === "completed"
  );

  const pendingInvoices = invoices.filter((invoice) =>
    ["pending", "overdue"].includes(getStatus(invoice.status))
  );

  const pendingAmount = pendingInvoices.reduce(
    (sum, invoice) => sum + Number(invoice.totalAmount || 0),
    0
  );

  const paidRevenue = invoices
    .filter((invoice) => getStatus(invoice.status) === "paid")
    .reduce(
      (sum, invoice) => sum + Number(invoice.totalAmount || 0),
      0
    );

  const totalSeconds = timeEntries.reduce(
    (sum, entry) => sum + Number(entry.duration || 0),
    0
  );

  const completedTasks = tasks.filter(
    (task) => getStatus(task.status) === "completed"
  );

  const taskCompletion = tasks.length
    ? Math.round((completedTasks.length / tasks.length) * 100)
    : 0;

  const upcomingTasks = useMemo(() => {
    const now = new Date();

    return tasks
      .filter((task) => {
        if (!task.dueDate || getStatus(task.status) === "completed") {
          return false;
        }

        const dueDate = new Date(task.dueDate);

        return (
          !Number.isNaN(dueDate.getTime()) &&
          dueDate >= new Date(now.toDateString())
        );
      })
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
      .slice(0, 5);
  }, [tasks]);

  const recentProjects = useMemo(
    () =>
      [...projects]
        .sort(
          (a, b) =>
            new Date(b.createdAt || 0) -
            new Date(a.createdAt || 0)
        )
        .slice(0, 5),
    [projects]
  );

  const monthlyRevenue = useMemo(() => {
    const months = [];

    for (let i = 5; i >= 0; i--) {
      const date = new Date();
      date.setDate(1);
      date.setMonth(date.getMonth() - i);

      months.push({
        key: `${date.getFullYear()}-${date.getMonth()}`,
        label: date.toLocaleDateString("en-IN", {
          month: "short",
        }),
        amount: 0,
      });
    }

    invoices
      .filter((invoice) => getStatus(invoice.status) === "paid")
      .forEach((invoice) => {
        const date = new Date(
          invoice.issueDate || invoice.createdAt
        );

        if (Number.isNaN(date.getTime())) return;

        const key = `${date.getFullYear()}-${date.getMonth()}`;
        const month = months.find((item) => item.key === key);

        if (month) {
          month.amount += Number(invoice.totalAmount || 0);
        }
      });

    return months;
  }, [invoices]);

  const maxRevenue = Math.max(
    ...monthlyRevenue.map((month) => month.amount),
    1
  );

  const projectStatuses = [
    {
      label: "Active",
      count: activeProjects.length,
      className: "active",
    },
    {
      label: "Completed",
      count: completedProjects.length,
      className: "completed",
    },
    {
      label: "Other",
      count:
        projects.length -
        activeProjects.length -
        completedProjects.length,
      className: "other",
    },
  ];

  const totalProjectCount = projects.length || 1;

  if (loading) {
    return (
      <div className="dashboard-loading">
        <div className="dashboard-spinner"></div>
        <p>Loading your workspace analytics...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="dashboard-error">
        <h3>Unable to load dashboard</h3>
        <p>{error}</p>
        <button onClick={fetchDashboardData}>
          Try Again
        </button>
      </div>
    );
  }

  return (
    <div className="analytics-dashboard">
      <div className="analytics-welcome">
        <div>
          <h1>Business Overview</h1>
          <p>Here's how your freelance business is performing.</p>
        </div>

        <div className="analytics-header-actions">
          <button
            className="sample-data-btn"
            onClick={handleLoadSampleData}
            disabled={sampleLoading}
          >
            {sampleLoading
              ? "Loading Sample Data..."
              : "＋ Load Sample Data"}
          </button>

          <span className="analytics-date">
            {new Date().toLocaleDateString("en-IN", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </span>
        </div>
      </div>

      {sampleMessage && (
        <div className="sample-data-message">
          <span>{sampleMessage}</span>
          <button
            type="button"
            onClick={() => setSampleMessage("")}
          >
            ×
          </button>
        </div>
      )}

      <section className="analytics-stats">
        <div className="analytics-stat-card purple">
          <div className="analytics-stat-icon">👥</div>
          <p>Total Clients</p>
          <h2>{clients.length}</h2>
          <span>Your client base</span>
        </div>

        <div className="analytics-stat-card blue">
          <div className="analytics-stat-icon">📁</div>
          <p>Active Projects</p>
          <h2>{activeProjects.length}</h2>
          <span>{completedProjects.length} completed</span>
        </div>

        <div className="analytics-stat-card orange">
          <div className="analytics-stat-icon">🧾</div>
          <p>Pending Invoices</p>
          <h2>{pendingInvoices.length}</h2>
          <span>{formatCurrency(pendingAmount)} awaiting payment</span>
        </div>

        <div className="analytics-stat-card green">
          <div className="analytics-stat-icon">⏱️</div>
          <p>Hours Tracked</p>
          <h2>{formatHours(totalSeconds)}</h2>
          <span>{timeEntries.length} time entries</span>
        </div>
      </section>

      <section className="analytics-finance-row">
        <div className="analytics-finance-card">
          <span>Total Revenue Received</span>
          <h2>{formatCurrency(paidRevenue)}</h2>
          <small>Based on invoices marked as paid</small>
        </div>

        <div className="analytics-finance-card">
          <span>Task Completion</span>
          <h2>{taskCompletion}%</h2>
          <div className="analytics-progress">
            <div style={{ width: `${taskCompletion}%` }}></div>
          </div>
          <small>
            {completedTasks.length} of {tasks.length} tasks completed
          </small>
        </div>
      </section>

      <section className="analytics-charts">
        <div className="analytics-panel revenue-panel">
          <div className="analytics-panel-heading">
            <div>
              <h3>Monthly Revenue</h3>
              <p>Paid invoices over the last six months</p>
            </div>
          </div>

          <div className="revenue-chart">
            {monthlyRevenue.map((month) => (
              <div className="revenue-column" key={month.key}>
                <div className="revenue-bar-area">
                  <div
                    className="revenue-bar"
                    style={{
                      height: `${(month.amount / maxRevenue) * 100}%`,
                      minHeight: month.amount > 0 ? "8px" : "0",
                    }}
                    title={formatCurrency(month.amount)}
                  ></div>
                </div>

                <strong>
                  {month.amount
                    ? formatCurrency(month.amount)
                    : "—"}
                </strong>

                <span>{month.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="analytics-panel project-panel">
          <h3>Project Overview</h3>
          <p>Distribution of your projects</p>

          <div className="project-status-list">
            {projectStatuses.map((item) => (
              <div className="project-status-item" key={item.label}>
                <div className="project-status-info">
                  <span className={`status-dot ${item.className}`}></span>
                  <span>{item.label}</span>
                  <strong>{item.count}</strong>
                </div>

                <div className="project-status-track">
                  <div
                    className={item.className}
                    style={{
                      width: `${(item.count / totalProjectCount) * 100}%`,
                    }}
                  ></div>
                </div>
              </div>
            ))}
          </div>

          <div className="project-total">
            <span>Total Projects</span>
            <strong>{projects.length}</strong>
          </div>
        </div>
      </section>

      <section className="analytics-bottom">
        <div className="analytics-panel">
          <div className="analytics-panel-heading">
            <div>
              <h3>Recent Projects</h3>
              <p>Your latest projects</p>
            </div>
          </div>

          {recentProjects.length === 0 ? (
            <div className="analytics-empty">
              No projects created yet.
            </div>
          ) : (
            <div className="analytics-list">
              {recentProjects.map((project) => (
                <div className="analytics-list-item" key={project._id}>
                  <div className="analytics-list-icon">📂</div>

                  <div className="analytics-list-content">
                    <strong>{project.title}</strong>
                    <span>
                      {project.client?.name || "Client project"}
                    </span>
                  </div>

                  <span
                    className={`analytics-badge ${getStatus(
                      project.status
                    )}`}
                  >
                    {project.status || "Unknown"}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="analytics-panel">
          <div className="analytics-panel-heading">
            <div>
              <h3>Upcoming Deadlines</h3>
              <p>Your next task deadlines</p>
            </div>
          </div>

          {upcomingTasks.length === 0 ? (
            <div className="analytics-empty">
              No upcoming deadlines.
            </div>
          ) : (
            <div className="analytics-list">
              {upcomingTasks.map((task) => (
                <div className="analytics-list-item" key={task._id}>
                  <div className="analytics-list-icon">📅</div>

                  <div className="analytics-list-content">
                    <strong>{task.title}</strong>
                    <span>
                      {task.project?.title || "Project task"}
                    </span>
                  </div>

                  <span className="deadline-date">
                    {new Date(task.dueDate).toLocaleDateString(
                      "en-IN",
                      {
                        day: "numeric",
                        month: "short",
                      }
                    )}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default Dashboard;
