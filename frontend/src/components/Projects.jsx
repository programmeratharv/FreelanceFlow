
import { useEffect, useState } from "react";
import API from "../api/axios";
import "./Projects.css";

function Projects() {
  const [projects, setProjects] = useState([]);
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingProject, setEditingProject] = useState(null);

  const initialForm = {
    title: "",
    description: "",
    client: "",
    status: "Pending",
    startDate: "",
    dueDate: "",
    budget: "",
  };

  const [formData, setFormData] = useState(initialForm);

  
  const fetchData = async () => {
    try {
      setLoading(true);
      setError("");

      const [projectResponse, clientResponse] =
        await Promise.all([
          API.get("/projects"),
          API.get("/clients"),
        ]);

      setProjects(projectResponse.data);
      setClients(clientResponse.data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to fetch project data."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

 
  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };


  const resetForm = () => {
    setFormData(initialForm);
    setEditingProject(null);
    setShowForm(false);
  };

  // Add or update project
  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      setError("");

      const payload = {
        ...formData,
        budget: Number(formData.budget) || 0,
        startDate: formData.startDate || null,
        dueDate: formData.dueDate || null,
      };

      if (editingProject) {
        await API.put(
          `/projects/${editingProject._id}`,
          payload
        );
      } else {
        await API.post("/projects", payload);
      }

      resetForm();
      await fetchData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to save project."
      );
    }
  };

  
  const handleEdit = (project) => {
    setEditingProject(project);

    setFormData({
      title: project.title || "",
      description: project.description || "",
      client: project.client?._id || "",
      status: project.status || "Pending",
      startDate: project.startDate
        ? project.startDate.slice(0, 10)
        : "",
      dueDate: project.dueDate
        ? project.dueDate.slice(0, 10)
        : "",
      budget: project.budget ?? "",
    });

    setShowForm(true);
  };

  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this project?"
    );

    if (!confirmed) return;

    try {
      setError("");
      await API.delete(`/projects/${id}`);
      await fetchData();
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Failed to delete project."
      );
    }
  };


  const filteredProjects = projects.filter((project) => {
    const searchText = search.toLowerCase();

    return [
      project.title,
      project.description,
      project.status,
      project.client?.name,
      project.client?.company,
    ]
      .filter(Boolean)
      .some((value) =>
        String(value).toLowerCase().includes(searchText)
      );
  });

  return (
    <div className="projects-page">

      <div className="projects-header">
        <div>
          <h1>Projects</h1>
          <p>Manage and track all your projects.</p>
        </div>

        <button
          className="add-project-btn"
          onClick={() => {
            resetForm();
            setShowForm(true);
          }}
        >
          + Add Project
        </button>
      </div>

      <div className="projects-toolbar">
        <input
          type="text"
          placeholder="Search projects..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <span>{filteredProjects.length} Projects</span>
      </div>

      {error && (
        <p className="projects-error">{error}</p>
      )}

      {showForm && (
        <div className="project-form-card">
          <h2>
            {editingProject ? "Edit Project" : "Add New Project"}
          </h2>

          <form onSubmit={handleSubmit}>

            <input
              name="title"
              placeholder="Project Title"
              value={formData.title}
              onChange={handleChange}
              required
            />

            <select
              name="client"
              value={formData.client}
              onChange={handleChange}
              required
            >
              <option value="">Select Client</option>

              {clients.map((client) => (
                <option key={client._id} value={client._id}>
                  {client.name}
                </option>
              ))}
            </select>

            <textarea
              name="description"
              placeholder="Project Description"
              value={formData.description}
              onChange={handleChange}
            />

            <select
              name="status"
              value={formData.status}
              onChange={handleChange}
            >
              <option value="Pending">Pending</option>
              <option value="In Progress">In Progress</option>
              <option value="Completed">Completed</option>
            </select>

            <label>Start Date</label>
            <input
              type="date"
              name="startDate"
              value={formData.startDate}
              onChange={handleChange}
            />

            <label>Due Date</label>
            <input
              type="date"
              name="dueDate"
              value={formData.dueDate}
              onChange={handleChange}
            />

            <input
              type="number"
              name="budget"
              placeholder="Project Budget"
              min="0"
              value={formData.budget}
              onChange={handleChange}
            />

            <div className="project-form-actions">
              <button type="submit">
                {editingProject ? "Update Project" : "Save Project"}
              </button>

              <button type="button" onClick={resetForm}>
                Cancel
              </button>
            </div>

          </form>
        </div>
      )}

      {loading ? (
        <p>Loading projects...</p>
      ) : filteredProjects.length === 0 ? (
        <div className="empty-projects">
          <h3>No projects found</h3>
          <p>Add your first project to get started.</p>
        </div>
      ) : (
        <div className="projects-grid">

          {filteredProjects.map((project) => (
            <div className="project-card" key={project._id}>

              <div className="project-info">
                <h3>{project.title}</h3>

                <span
                  className={`project-status ${project.status
                    .toLowerCase()
                    .replace(" ", "-")}`}
                >
                  {project.status}
                </span>

                <p>{project.description || "No description"}</p>

                <p>
                  Client: {project.client?.name || "Unknown"}
                </p>

                <p>
                  Budget: ₹{Number(project.budget || 0).toLocaleString("en-IN")}
                </p>


<p>
  Tracked Time: {Number(project.trackedHours || 0).toFixed(2)} hours
</p>

<p>
  Hourly Rate: ₹
  {Number(project.hourlyRate || 0).toLocaleString("en-IN")}/hour
</p>

<p>
  Budget Used: ₹
  {Number(project.budgetUsed || 0).toLocaleString("en-IN")}
</p>

<p>
  Remaining Budget: ₹
  {Number(project.remainingBudget || 0).toLocaleString("en-IN")}
</p>

<div className="budget-progress-section">
  <div className="budget-progress-label">
    <strong>Budget Utilization</strong>
    <span>
      {Number(project.budgetUtilization || 0).toFixed(1)}%
    </span>
  </div>

  <div className="budget-progress-track">
    <div
      className="budget-progress-fill"
      style={{
        width: `${Math.min(
          Math.max(Number(project.budgetUtilization || 0), 0),
          100
        )}%`,
      }}
    />
  </div>
</div>


                <p>
                  Start: {project.startDate
                    ? new Date(project.startDate).toLocaleDateString()
                    : "Not set"}
                </p>

                <p>
                  Due: {project.dueDate
                    ? new Date(project.dueDate).toLocaleDateString()
                    : "Not set"}
                </p>
              </div>

              <div className="project-actions">
                <button onClick={() => handleEdit(project)}>
                  Edit
                </button>

                <button
                  onClick={() => handleDelete(project._id)}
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

export default Projects;
