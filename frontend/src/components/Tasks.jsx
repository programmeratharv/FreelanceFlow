
import { useEffect, useState } from "react";
import API from "../api/axios";
import "./Tasks.css";

function Tasks() {
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingTask, setEditingTask] = useState(null);

  const initialForm = {
    title: "",
    description: "",
    project: "",
    priority: "Medium",
    status: "Pending",
    dueDate: "",
  };

  const [formData, setFormData] = useState(initialForm);

  // Fetch tasks and projects
  const fetchData = async () => {
    try {
      setLoading(true);
      setError("");

      const [taskResponse, projectResponse] =
        await Promise.all([
          API.get("/tasks"),
          API.get("/projects"),
        ]);

      setTasks(taskResponse.data);
      setProjects(projectResponse.data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to fetch task data."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Handle input changes
  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  // Reset form
  const resetForm = () => {
    setFormData(initialForm);
    setEditingTask(null);
    setShowForm(false);
  };

  // Add or update task
  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setError("");

      const payload = {
        ...formData,
        dueDate: formData.dueDate || null,
      };

      if (editingTask) {
        await API.put(
          `/tasks/${editingTask._id}`,
          payload
        );
      } else {
        await API.post("/tasks", payload);
      }

      resetForm();
      await fetchData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to save task."
      );
    }
  };

  // Edit task
  const handleEdit = (task) => {
    setEditingTask(task);

    setFormData({
      title: task.title || "",
      description: task.description || "",
      project: task.project?._id || "",
      priority: task.priority || "Medium",
      status: task.status || "Pending",
      dueDate: task.dueDate
        ? task.dueDate.slice(0, 10)
        : "",
    });

    setShowForm(true);
  };

  // Delete task
  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this task?"
    );

    if (!confirmed) return;

    try {
      setError("");
      await API.delete(`/tasks/${id}`);
      await fetchData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to delete task."
      );
    }
  };

  // Search tasks
  const filteredTasks = tasks.filter((task) => {
    const searchText = search.toLowerCase();

    return [
      task.title,
      task.description,
      task.status,
      task.priority,
      task.project?.title,
    ]
      .filter(Boolean)
      .some((value) =>
        String(value).toLowerCase().includes(searchText)
      );
  });

  return (
    <div className="tasks-page">

      <div className="tasks-header">
        <div>
          <h1>Tasks</h1>
          <p>Organize and track your daily work.</p>
        </div>

        <button
          className="add-task-btn"
          onClick={() => {
            resetForm();
            setShowForm(true);
          }}
        >
          + Add Task
        </button>
      </div>

      <div className="tasks-toolbar">
        <input
          type="text"
          placeholder="Search tasks..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <span>{filteredTasks.length} Tasks</span>
      </div>

      {error && (
        <p className="tasks-error">{error}</p>
      )}

      {showForm && (
        <div className="task-form-card">
          <h2>
            {editingTask ? "Edit Task" : "Add New Task"}
          </h2>

          <form onSubmit={handleSubmit}>

            <input
              name="title"
              placeholder="Task Title"
              value={formData.title}
              onChange={handleChange}
              required
            />

            <select
              name="project"
              value={formData.project}
              onChange={handleChange}
              required
            >
              <option value="">Select Project</option>

              {projects.map((project) => (
                <option key={project._id} value={project._id}>
                  {project.title}
                </option>
              ))}
            </select>

            <textarea
              name="description"
              placeholder="Task Description"
              value={formData.description}
              onChange={handleChange}
            />

            <select
              name="priority"
              value={formData.priority}
              onChange={handleChange}
            >
              <option value="Low">Low Priority</option>
              <option value="Medium">Medium Priority</option>
              <option value="High">High Priority</option>
            </select>

            <select
              name="status"
              value={formData.status}
              onChange={handleChange}
            >
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
            </select>

            <label>Due Date</label>

            <input
              type="date"
              name="dueDate"
              value={formData.dueDate}
              onChange={handleChange}
            />

            <div className="task-form-actions">
              <button type="submit">
                {editingTask ? "Update Task" : "Save Task"}
              </button>

              <button type="button" onClick={resetForm}>
                Cancel
              </button>
            </div>

          </form>
        </div>
      )}

      {loading ? (
        <p>Loading tasks...</p>
      ) : filteredTasks.length === 0 ? (
        <div className="empty-tasks">
          <h3>No tasks found</h3>
          <p>Add your first task to get started.</p>
        </div>
      ) : (
        <div className="tasks-grid">

          {filteredTasks.map((task) => (
            <div className="task-card" key={task._id}>

              <div className="task-info">
                <h3>{task.title}</h3>

                <div className="task-badges">
                  <span
                    className={`task-status ${task.status
                      .toLowerCase()
                      .replace(" ", "-")}`}
                  >
                    {task.status}
                  </span>

                  <span
                    className={`task-priority ${task.priority.toLowerCase()}`}
                  >
                    {task.priority} Priority
                  </span>
                </div>

                <p>
                  {task.description || "No description"}
                </p>

                <p>
                  Project: {task.project?.title || "Unknown"}
                </p>

                <p>
                  Due: {task.dueDate
                    ? new Date(task.dueDate).toLocaleDateString()
                    : "Not set"}
                </p>
              </div>

              <div className="task-actions">
                <button onClick={() => handleEdit(task)}>
                  Edit
                </button>

                <button
                  onClick={() => handleDelete(task._id)}
                >
                  Delete
                </button>
              </div>

            </div>
          ))}

        </div>
      )}

    </div>
  );
}

export default Tasks;
