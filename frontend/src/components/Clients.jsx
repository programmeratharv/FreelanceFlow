
import { useEffect, useState } from "react";
import API from "../api/axios";
import "./Clients.css";

function Clients() {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingClient, setEditingClient] = useState(null);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    company: "",
    address: "",
    hourlyRate: 0,
  });

  const fetchClients = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await API.get("/clients");

      setClients(
        Array.isArray(response.data)
          ? response.data
          : response.data.clients || []
      );
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to fetch clients."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClients();
  }, []);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const resetForm = () => {
    setFormData({
      name: "",
      email: "",
      phone: "",
      company: "",
      address: "",
      hourlyRate: 0,
    });

    setEditingClient(null);
    setShowForm(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    try {
      const payload = {
        ...formData,
        hourlyRate: Number(formData.hourlyRate),
      };

      if (editingClient) {
        await API.put(
          `/clients/${editingClient._id}`,
          payload
        );
      } else {
        await API.post("/clients", payload);
      }

      resetForm();
      await fetchClients();
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to save client."
      );
    }
  };

  const handleEdit = (client) => {
    setEditingClient(client);

    setFormData({
      name: client.name || "",
      email: client.email || "",
      phone: client.phone || "",
      company: client.company || "",
      address: client.address || "",
      hourlyRate: client.hourlyRate ?? 0,
    });

    setShowForm(true);
  };

  const handleDelete = async (id) => {
    const confirmed = window.confirm(
      "Are you sure you want to delete this client?"
    );

    if (!confirmed) return;

    try {
      await API.delete(`/clients/${id}`);
      await fetchClients();
    } catch (err) {
      setError(
        err.response?.data?.message || "Failed to delete client."
      );
    }
  };

  const filteredClients = clients.filter((client) =>
    [
      client.name,
      client.email,
      client.company,
      client.phone,
    ]
      .filter(Boolean)
      .some((value) =>
        value.toLowerCase().includes(search.toLowerCase())
      )
  );

  return (
    <div className="clients-page">
      <div className="clients-header">
        <div>
          <h1>Clients</h1>
          <p>Manage your clients and relationships.</p>
        </div>

        <button
          className="add-client-btn"
          onClick={() => {
            resetForm();
            setShowForm(true);
          }}
        >
          + Add Client
        </button>
      </div>

      <div className="clients-toolbar">
        <input
          type="text"
          placeholder="Search clients..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <span>{filteredClients.length} Clients</span>
      </div>

      {error && <p className="clients-error">{error}</p>}

      {showForm && (
        <div className="client-form-card">
          <h2>
            {editingClient ? "Edit Client" : "Add New Client"}
          </h2>

          <form onSubmit={handleSubmit}>
            <input
              name="name"
              placeholder="Client Name"
              value={formData.name}
              onChange={handleChange}
              required
            />

            <input
              name="email"
              type="email"
              placeholder="Email Address"
              value={formData.email}
              onChange={handleChange}
              required
            />

            <input
              name="phone"
              placeholder="Phone Number"
              value={formData.phone}
              onChange={handleChange}
            />

            <input
              name="company"
              placeholder="Company Name"
              value={formData.company}
              onChange={handleChange}
            />

            <input
              name="address"
              placeholder="Address"
              value={formData.address}
              onChange={handleChange}
            />

            {/* HOURLY RATE FIELD */}
            <input
              name="hourlyRate"
              type="number"
              placeholder="Hourly Rate (₹)"
              min="0"
              step="0.01"
              value={formData.hourlyRate}
              onChange={handleChange}
              required
            />

            <div className="form-actions">
              <button type="submit">
                {editingClient ? "Update Client" : "Save Client"}
              </button>

              <button type="button" onClick={resetForm}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <p>Loading clients...</p>
      ) : filteredClients.length === 0 ? (
        <div className="empty-clients">
          <h3>No clients found</h3>
          <p>Add your first client to get started.</p>
        </div>
      ) : (
        <div className="clients-grid">
          {filteredClients.map((client) => (
            <div className="client-card" key={client._id}>
              <div className="client-info">
                <h3>{client.name}</h3>
                <p>{client.company || "No company"}</p>
                <p>{client.email}</p>
                <p>{client.phone || "No phone number"}</p>
                <p>{client.address || "No address"}</p>

                <p className="client-hourly-rate">
                  Hourly Rate: ₹
                  {Number(client.hourlyRate || 0).toLocaleString("en-IN")}
                  /hour
                </p>
              </div>

              <div className="client-actions">
                <button onClick={() => handleEdit(client)}>
                  Edit
                </button>

                <button
                  onClick={() => handleDelete(client._id)}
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

export default Clients;
