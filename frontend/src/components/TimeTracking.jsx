
import { useEffect, useState } from "react";
import API from "../api/axios";
import "./TimeTracking.css";

function TimeTracking() {
  const [entries, setEntries] = useState([]);
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [activeTimer, setActiveTimer] = useState(null);

  const [selectedProject, setSelectedProject] = useState("");
  const [selectedTask, setSelectedTask] = useState("");
  const [description, setDescription] = useState("");
  const [elapsed, setElapsed] = useState(0);

  const [manualProject, setManualProject] = useState("");
  const [manualTask, setManualTask] = useState("");
  const [manualDescription, setManualDescription] = useState("");
  const [manualStart, setManualStart] = useState("");
  const [manualEnd, setManualEnd] = useState("");

  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const loadData = async () => {
    try {
      const [entryRes, projectRes, taskRes, activeRes] =
        await Promise.all([
          API.get("/time"),
          API.get("/projects"),
          API.get("/tasks"),
          API.get("/time/active"),
        ]);

      setEntries(entryRes.data);
      setProjects(projectRes.data);
      setTasks(taskRes.data);
      setActiveTimer(activeRes.data);

      if (activeRes.data) {
        setSelectedProject(activeRes.data.project?._id || "");
        setSelectedTask(activeRes.data.task?._id || "");
        setDescription(activeRes.data.description || "");
      }
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Unable to load time tracking data."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (!activeTimer) {
      setElapsed(0);
      return;
    }

    const updateTimer = () => {
      const seconds = Math.floor(
        (Date.now() - new Date(activeTimer.startTime).getTime()) / 1000
      );
      setElapsed(Math.max(0, seconds));
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);

    return () => clearInterval(interval);
  }, [activeTimer]);

  const formatTime = (seconds) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    return [hrs, mins, secs]
      .map((value) => String(value).padStart(2, "0"))
      .join(":");
  };

  const formatDuration = (seconds = 0) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);

    return `${hrs}h ${mins}m`;
  };

  const startTimer = async () => {
    if (!selectedProject) {
      setMessage("Please select a project first.");
      return;
    }

    try {
      await API.post("/time/start", {
        project: selectedProject,
        task: selectedTask || null,
        description,
      });

      setMessage("Timer started successfully!");
      await loadData();
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Unable to start timer."
      );
    }
  };

  const stopTimer = async () => {
    if (!activeTimer) return;

    try {
      await API.put(`/time/stop/${activeTimer._id}`);

      setMessage("Timer stopped successfully!");
      await loadData();
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Unable to stop timer."
      );
    }
  };

  const addManualEntry = async (event) => {
    event.preventDefault();

    if (!manualProject || !manualStart || !manualEnd) {
      setMessage("Please fill in the required manual entry fields.");
      return;
    }

    try {
      await API.post("/time/manual", {
        project: manualProject,
        task: manualTask || null,
        description: manualDescription,
        startTime: new Date(manualStart).toISOString(),
        endTime: new Date(manualEnd).toISOString(),
      });

      setMessage("Manual time entry added successfully!");

      setManualTask("");
      setManualDescription("");
      setManualStart("");
      setManualEnd("");

      await loadData();
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Unable to add manual entry."
      );
    }
  };

  const deleteEntry = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this time entry?"
    );

    if (!confirmed) return;

    try {
      await API.delete(`/time/${id}`);
      setMessage("Time entry deleted successfully!");
      await loadData();
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Unable to delete entry."
      );
    }
  };

  const totalSeconds = entries.reduce(
    (total, entry) => total + (entry.duration || 0),
    0
  );

  const getProjectName = (entry) =>
    entry.project?.title || "Unknown project";

  const getTaskName = (entry) =>
    entry.task?.title || "No task";

  if (loading) {
    return <div className="time-loading">Loading time tracking...</div>;
  }

  return (
    <div className="time-page">
      <div className="time-header">
        <div>
          <h1>Time Tracking</h1>
          <p>Track your work hours and manage your productivity.</p>
        </div>
      </div>

      {message && (
        <div className="time-message">
          {message}
          <button onClick={() => setMessage("")}>×</button>
        </div>
      )}

      <div className="time-stats">
        <div className="time-stat-card">
          <span>Total Tracked Time</span>
          <h2>{formatDuration(totalSeconds)}</h2>
        </div>

        <div className="time-stat-card">
          <span>Total Entries</span>
          <h2>{entries.length}</h2>
        </div>

        <div className="time-stat-card">
          <span>Timer Status</span>
          <h2 className={activeTimer ? "timer-running" : ""}>
            {activeTimer ? "Running" : "Stopped"}
          </h2>
        </div>
      </div>

      <div className="time-main-grid">
        <div className="time-card timer-card">
          <h2>Live Timer</h2>
          <p>Start tracking your work session.</p>

          <div className="live-timer">
            {formatTime(elapsed)}
          </div>

          <div className="time-form-group">
            <label>Project</label>
            <select
              value={selectedProject}
              onChange={(e) => setSelectedProject(e.target.value)}
              disabled={!!activeTimer}
            >
              <option value="">Select Project</option>
              {projects.map((project) => (
                <option key={project._id} value={project._id}>
                  {project.title}
                </option>
              ))}
            </select>
          </div>

          <div className="time-form-group">
            <label>Task (Optional)</label>
            <select
              value={selectedTask}
              onChange={(e) => setSelectedTask(e.target.value)}
              disabled={!!activeTimer}
            >
              <option value="">Select Task</option>
              {tasks
                .filter((task) => task.project?._id === selectedProject || task.project === selectedProject)
                .map((task) => (
                  <option key={task._id} value={task._id}>
                    {task.title}
                  </option>
                ))}
            </select>
          </div>

          <div className="time-form-group">
            <label>Description</label>
            <input
              type="text"
              placeholder="What are you working on?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={!!activeTimer}
            />
          </div>

          {!activeTimer ? (
            <button className="start-timer-btn" onClick={startTimer}>
              ▶ Start Timer
            </button>
          ) : (
            <button className="stop-timer-btn" onClick={stopTimer}>
              ■ Stop Timer
            </button>
          )}
        </div>

        <div className="time-card manual-card">
          <h2>Manual Time Entry</h2>
          <p>Add hours if you forgot to start the timer.</p>

          <form onSubmit={addManualEntry}>
            <div className="time-form-group">
              <label>Project *</label>
              <select
                value={manualProject}
                onChange={(e) => {
                  setManualProject(e.target.value);
                  setManualTask("");
                }}
                required
              >
                <option value="">Select Project</option>
                {projects.map((project) => (
                  <option key={project._id} value={project._id}>
                    {project.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="time-form-group">
              <label>Task (Optional)</label>
              <select
                value={manualTask}
                onChange={(e) => setManualTask(e.target.value)}
              >
                <option value="">Select Task</option>
                {tasks
                  .filter((task) => task.project?._id === manualProject || task.project === manualProject)
                  .map((task) => (
                    <option key={task._id} value={task._id}>
                      {task.title}
                    </option>
                  ))}
              </select>
            </div>

            <div className="time-form-group">
              <label>Description</label>
              <input
                type="text"
                placeholder="Work description"
                value={manualDescription}
                onChange={(e) => setManualDescription(e.target.value)}
              />
            </div>

            <div className="time-form-group">
              <label>Start Time *</label>
              <input
                type="datetime-local"
                value={manualStart}
                onChange={(e) => setManualStart(e.target.value)}
                required
              />
            </div>

            <div className="time-form-group">
              <label>End Time *</label>
              <input
                type="datetime-local"
                value={manualEnd}
                onChange={(e) => setManualEnd(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="manual-submit-btn">
              + Add Time Entry
            </button>
          </form>
        </div>
      </div>

      <div className="time-card history-card">
        <div className="history-heading">
          <div>
            <h2>Time Entry History</h2>
            <p>Your recently tracked work sessions.</p>
          </div>
        </div>

        {entries.length === 0 ? (
          <div className="time-empty">
            No time entries yet. Start tracking your first session!
          </div>
        ) : (
          <div className="time-table-wrapper">
            <table className="time-table">
              <thead>
                <tr>
                  <th>Project</th>
                  <th>Task</th>
                  <th>Description</th>
                  <th>Date</th>
                  <th>Duration</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>
                {entries.map((entry) => (
                  <tr key={entry._id}>
                    <td>{getProjectName(entry)}</td>
                    <td>{getTaskName(entry)}</td>
                    <td>{entry.description || "—"}</td>
                    <td>
                      {new Date(entry.startTime).toLocaleDateString()}
                    </td>
                    <td>{formatDuration(entry.duration)}</td>
                    <td>
                      <span
                        className={
                          entry.endTime
                            ? "time-status completed"
                            : "time-status active"
                        }
                      >
                        {entry.endTime ? "Completed" : "Running"}
                      </span>
                    </td>
                    <td>
                      {entry.endTime && (
                        <button
                          className="delete-time-btn"
                          onClick={() => deleteEntry(entry._id)}
                        >
                          Delete
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default TimeTracking;
