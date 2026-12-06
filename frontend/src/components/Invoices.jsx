
import { useEffect, useMemo, useState } from "react";
import API from "../api/axios";
import "./Invoices.css";
import generateInvoicePDF from "../utils/generateInvoicePDF";

function Invoices() {
  const [invoices, setInvoices] = useState([]);
  const [clients, setClients] = useState([]);
  const [projects, setProjects] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("All");

  const initialForm = {
    invoiceNumber: `INV-${Date.now().toString().slice(-6)}`,
    client: "",
    project: "",
    issueDate: new Date().toISOString().slice(0, 10),
    dueDate: "",
    taxRate: 18,
    status: "Pending",
    notes: "",
    items: [{ description: "", quantity: 1, rate: 0 }],
  };

  const [form, setForm] = useState(initialForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [showTimeInvoiceForm, setShowTimeInvoiceForm] = useState(false);
const [generatingTimeInvoice, setGeneratingTimeInvoice] = useState(false);

const [timeInvoiceForm, setTimeInvoiceForm] = useState({
  client: "",
  startDate: new Date().toISOString().slice(0, 10),
  endDate: new Date().toISOString().slice(0, 10),
  dueDate: new Date(Date.now() + 7 * 86400000)
    .toISOString()
    .slice(0, 10),
  taxRate: 18,
});

  const loadData = async () => {
    try {
      const [invoiceRes, clientRes, projectRes] = await Promise.all([
        API.get("/invoices"),
        API.get("/clients"),
        API.get("/projects"),
      ]);

      setInvoices(invoiceRes.data);
      setClients(clientRes.data);
      setProjects(projectRes.data);
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Unable to load invoice data."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const subtotal = useMemo(
    () =>
      form.items.reduce(
        (sum, item) =>
          sum +
          (Number(item.quantity) || 0) * (Number(item.rate) || 0),
        0
      ),
    [form.items]
  );

  const taxAmount = subtotal * (Number(form.taxRate) || 0) / 100;
  const totalAmount = subtotal + taxAmount;

  const formatCurrency = (amount) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(amount || 0);

  const formatDate = (date) =>
    date ? new Date(date).toLocaleDateString("en-IN") : "—";

  const updateField = (field, value) => {
    setForm((previous) => ({ ...previous, [field]: value }));
  };

  const updateItem = (index, field, value) => {
    setForm((previous) => ({
      ...previous,
      items: previous.items.map((item, i) =>
        i === index ? { ...item, [field]: value } : item
      ),
    }));
  };

  const addItem = () => {
    setForm((previous) => ({
      ...previous,
      items: [
        ...previous.items,
        { description: "", quantity: 1, rate: 0 },
      ],
    }));
  };

  const removeItem = (index) => {
    if (form.items.length === 1) {
      setMessage("An invoice must have at least one item.");
      return;
    }

    setForm((previous) => ({
      ...previous,
      items: previous.items.filter((_, i) => i !== index),
    }));
  };

  const openCreateForm = () => {
    setEditingId(null);
    setForm({
      ...initialForm,
      invoiceNumber: `INV-${Date.now().toString().slice(-6)}`,
      issueDate: new Date().toISOString().slice(0, 10),
    });
    setMessage("");
    setShowForm(true);
  };

  const openEditForm = (invoice) => {
    setEditingId(invoice._id);

    setForm({
      invoiceNumber: invoice.invoiceNumber,
      client: invoice.client?._id || invoice.client || "",
      project: invoice.project?._id || invoice.project || "",
      issueDate: invoice.issueDate
        ? new Date(invoice.issueDate).toISOString().slice(0, 10)
        : "",
      dueDate: invoice.dueDate
        ? new Date(invoice.dueDate).toISOString().slice(0, 10)
        : "",
      taxRate: invoice.taxRate ?? 0,
      status: invoice.status,
      notes: invoice.notes || "",
      items: invoice.items?.length
        ? invoice.items.map((item) => ({
            description: item.description,
            quantity: item.quantity,
            rate: item.rate,
          }))
        : [{ description: "", quantity: 1, rate: 0 }],
    });

    setMessage("");
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    if (!form.client) {
      setMessage("Please select a client.");
      return;
    }

    if (!form.dueDate) {
      setMessage("Please select a due date.");
      return;
    }

    if (form.items.some(
      (item) =>
        !item.description.trim() ||
        Number(item.quantity) < 1 ||
        Number(item.rate) < 0
    )) {
      setMessage("Please enter valid details for every invoice item.");
      return;
    }

    if (new Date(form.dueDate) < new Date(form.issueDate)) {
      setMessage("Due date cannot be before issue date.");
      return;
    }

    const payload = {
      ...form,
      taxRate: Number(form.taxRate),
      items: form.items.map((item) => ({
        ...item,
        quantity: Number(item.quantity),
        rate: Number(item.rate),
      })),
    };

    try {
      setSaving(true);

      if (editingId) {
        await API.put(`/invoices/${editingId}`, payload);
        setMessage("Invoice updated successfully!");
      } else {
        await API.post("/invoices", payload);
        setMessage("Invoice created successfully!");
      }

      setShowForm(false);
      setEditingId(null);
      await loadData();
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Unable to save invoice."
      );
    } finally {
      setSaving(false);
    }
  };

  const generateFromTimeEntries = async (event) => {
  event.preventDefault();

  if (!timeInvoiceForm.client) {
    setMessage("Please select a client.");
    return;
  }

  if (timeInvoiceForm.endDate < timeInvoiceForm.startDate) {
    setMessage("End date cannot be before start date.");
    return;
  }

  try {
    setGeneratingTimeInvoice(true);
    const response = await API.post(
      "/invoices/from-time-entries",
      timeInvoiceForm
    );

    setMessage(
      `${response.data.message} Invoice: ${response.data.invoice.invoiceNumber}`
    );

    setShowTimeInvoiceForm(false);
    await loadData();
  } catch (error) {
    setMessage(
      error.response?.data?.message ||
        "Unable to generate invoice from time entries."
    );
  } finally {
    setGeneratingTimeInvoice(false);
  }
};

  const deleteInvoice = async (id) => {
    if (!window.confirm("Are you sure you want to delete this invoice?")) {
      return;
    }

    try {
      await API.delete(`/invoices/${id}`);
      setMessage("Invoice deleted successfully!");
      await loadData();
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Unable to delete invoice."
      );
    }
  };
const downloadInvoicePDF = async (id) => {
  try {
    setMessage("Checking Pro subscription...");

    const response = await API.get(
      `/invoices/${id}/pdf-access`
    );

    generateInvoicePDF(response.data);

    setMessage("Invoice PDF downloaded successfully!");
  } catch (error) {
    setMessage(
      error.response?.data?.message ||
        "Unable to download invoice PDF."
    );
  }
};


  const changeStatus = async (invoice, status) => {
    try {
      await API.put(`/invoices/${invoice._id}`, { status });
      setMessage(`Invoice marked as ${status}.`);
      await loadData();
    } catch (error) {
      setMessage(
        error.response?.data?.message || "Unable to update invoice status."
      );
    }
  };

  const filteredInvoices = invoices.filter((invoice) => {
    const searchText = search.toLowerCase();

    const matchesSearch =
      invoice.invoiceNumber?.toLowerCase().includes(searchText) ||
      invoice.client?.name?.toLowerCase().includes(searchText) ||
      invoice.client?.company?.toLowerCase().includes(searchText);

    const matchesFilter =
      filter === "All" || invoice.status === filter;

    return matchesSearch && matchesFilter;
  });

  const paidTotal = invoices
    .filter((invoice) => invoice.status === "Paid")
    .reduce((sum, invoice) => sum + invoice.totalAmount, 0);

  const pendingTotal = invoices
    .filter((invoice) => invoice.status === "Pending")
    .reduce((sum, invoice) => sum + invoice.totalAmount, 0);

  const overdueTotal = invoices
    .filter((invoice) => invoice.status === "Overdue")
    .reduce((sum, invoice) => sum + invoice.totalAmount, 0);

  if (loading) {
    return <div className="invoice-loading">Loading invoices...</div>;
  }

  return (
    <div className="invoice-page">
      <div className="invoice-header">
        <div>
          <h1>Invoices</h1>
          <p>Create, manage and track your client payments.</p>
        </div>

        <div className="invoice-header-actions">
  <button
    className="time-invoice-btn"
    onClick={() => {
      setShowForm(false);
      setShowTimeInvoiceForm((previous) => !previous);
    }}
  >
    Generate from Time Logs
  </button>

  <button className="create-invoice-btn" onClick={openCreateForm}>
    + Create Invoice
  </button>
</div>
      </div>

      {message && (
        <div className="invoice-message">
          <span>{message}</span>
          <button onClick={() => setMessage("")}>×</button>
        </div>
      )}

      <div className="invoice-stats">
        <div className="invoice-stat-card">
          <span>Total Invoices</span>
          <h2>{invoices.length}</h2>
          <small>All created invoices</small>
        </div>

        <div className="invoice-stat-card">
          <span>Paid Amount</span>
          <h2>{formatCurrency(paidTotal)}</h2>
          <small className="invoice-green">Successfully received</small>
        </div>

        <div className="invoice-stat-card">
          <span>Pending Amount</span>
          <h2>{formatCurrency(pendingTotal)}</h2>
          <small>Awaiting payment</small>
        </div>

        <div className="invoice-stat-card">
          <span>Overdue Amount</span>
          <h2>{formatCurrency(overdueTotal)}</h2>
          <small className="invoice-red">Past due date</small>
        </div>
      </div>


{showTimeInvoiceForm && (
  <div className="invoice-card invoice-form-card">
    <div className="invoice-form-heading">
      <div>
        <h2>Generate Invoice from Time Logs</h2>
        <p>Automatically bill completed, unbilled hours.</p>
      </div>
      <button
        type="button"
        className="invoice-close-btn"
        onClick={() => setShowTimeInvoiceForm(false)}
      >
        ×
      </button>
    </div>

    <form onSubmit={generateFromTimeEntries}>
      <div className="invoice-form-grid">
        <div className="invoice-field">
          <label>Client *</label>
          <select
            value={timeInvoiceForm.client}
            onChange={(e) =>
              setTimeInvoiceForm((prev) => ({
                ...prev,
                client: e.target.value,
              }))
            }
            required
          >
            <option value="">Select Client</option>
            {clients.map((client) => (
              <option key={client._id} value={client._id}>
                {client.name} — ₹{client.hourlyRate || 0}/hour
              </option>
            ))}
          </select>
        </div>

        <div className="invoice-field">
          <label>Start Date *</label>
          <input
            type="date"
            value={timeInvoiceForm.startDate}
            onChange={(e) =>
              setTimeInvoiceForm((prev) => ({
                ...prev,
                startDate: e.target.value,
              }))
            }
            required
          />
        </div>

        <div className="invoice-field">
          <label>End Date *</label>
          <input
            type="date"
            value={timeInvoiceForm.endDate}
            onChange={(e) =>
              setTimeInvoiceForm((prev) => ({
                ...prev,
                endDate: e.target.value,
              }))
            }
            required
          />
        </div>

        <div className="invoice-field">
          <label>Payment Due Date *</label>
          <input
            type="date"
            value={timeInvoiceForm.dueDate}
            onChange={(e) =>
              setTimeInvoiceForm((prev) => ({
                ...prev,
                dueDate: e.target.value,
              }))
            }
            required
          />
        </div>

        <div className="invoice-field">
          <label>Tax Rate (%)</label>
          <input
            type="number"
            min="0"
            max="100"
            step="0.01"
            value={timeInvoiceForm.taxRate}
            onChange={(e) =>
              setTimeInvoiceForm((prev) => ({
                ...prev,
                taxRate: e.target.value,
              }))
            }
          />
        </div>
      </div>

      <div className="invoice-form-actions">
        <button
          type="button"
          className="invoice-cancel-btn"
          onClick={() => setShowTimeInvoiceForm(false)}
        >
          Cancel
        </button>

        <button
          type="submit"
          className="invoice-save-btn"
          disabled={generatingTimeInvoice}
        >
          {generatingTimeInvoice
            ? "Generating..."
            : "Generate Invoice"}
        </button>
      </div>
    </form>
  </div>
)}


      {showForm && (
        <div className="invoice-card invoice-form-card">
          <div className="invoice-form-heading">
            <div>
              <h2>{editingId ? "Edit Invoice" : "Create New Invoice"}</h2>
              <p>Enter the invoice details below.</p>
            </div>

            <button
              type="button"
              className="invoice-close-btn"
              onClick={() => setShowForm(false)}
            >
              ×
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="invoice-form-grid">
              <div className="invoice-field">
                <label>Invoice Number *</label>
                <input
                  value={form.invoiceNumber}
                  onChange={(e) =>
                    updateField("invoiceNumber", e.target.value)
                  }
                  required
                />
              </div>

              <div className="invoice-field">
                <label>Client *</label>
                <select
                  value={form.client}
                  onChange={(e) => updateField("client", e.target.value)}
                  required
                >
                  <option value="">Select Client</option>
                  {clients.map((client) => (
                    <option key={client._id} value={client._id}>
                      {client.name}{client.company ? ` — ${client.company}` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="invoice-field">
                <label>Project (Optional)</label>
                <select
                  value={form.project}
                  onChange={(e) => updateField("project", e.target.value)}
                >
                  <option value="">Select Project</option>
                  {projects.map((project) => (
                    <option key={project._id} value={project._id}>
                      {project.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="invoice-field">
                <label>Issue Date *</label>
                <input
                  type="date"
                  value={form.issueDate}
                  onChange={(e) => updateField("issueDate", e.target.value)}
                  required
                />
              </div>

              <div className="invoice-field">
                <label>Due Date *</label>
                <input
                  type="date"
                  value={form.dueDate}
                  onChange={(e) => updateField("dueDate", e.target.value)}
                  required
                />
              </div>

              <div className="invoice-field">
                <label>Tax Rate (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={form.taxRate}
                  onChange={(e) => updateField("taxRate", e.target.value)}
                />
              </div>

              <div className="invoice-field">
                <label>Status</label>
                <select
                  value={form.status}
                  onChange={(e) => updateField("status", e.target.value)}
                >
                  <option value="Draft">Draft</option>
                  <option value="Pending">Pending</option>
                  <option value="Paid">Paid</option>
                </select>
              </div>
            </div>

            <div className="invoice-items-heading">
              <h3>Invoice Items</h3>
              <button
                type="button"
                className="add-invoice-item-btn"
                onClick={addItem}
              >
                + Add Item
              </button>
            </div>

            {form.items.map((item, index) => (
              <div className="invoice-item-row" key={index}>
                <div className="invoice-field item-description">
                  <label>Description *</label>
                  <input
                    placeholder="e.g. Website development"
                    value={item.description}
                    onChange={(e) =>
                      updateItem(index, "description", e.target.value)
                    }
                    required
                  />
                </div>

                <div className="invoice-field item-quantity">
                  <label>Qty *</label>
                  <input
                    type="number"
                    min="1"
                    value={item.quantity}
                    onChange={(e) =>
                      updateItem(index, "quantity", e.target.value)
                    }
                    required
                  />
                </div>

                <div className="invoice-field item-rate">
                  <label>Rate (₹) *</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.rate}
                    onChange={(e) =>
                      updateItem(index, "rate", e.target.value)
                    }
                    required
                  />
                </div>

                <div className="invoice-item-total">
                  <label>Amount</label>
                  <strong>
                    {formatCurrency(
                      Number(item.quantity) * Number(item.rate)
                    )}
                  </strong>
                </div>

                <button
                  type="button"
                  className="remove-invoice-item-btn"
                  onClick={() => removeItem(index)}
                  title="Remove item"
                >
                  ×
                </button>
              </div>
            ))}

            <div className="invoice-notes-field invoice-field">
              <label>Notes</label>
              <textarea
                rows="3"
                placeholder="Additional notes or payment instructions..."
                value={form.notes}
                onChange={(e) => updateField("notes", e.target.value)}
              />
            </div>

            <div className="invoice-calculation">
              <div>
                <span>Subtotal</span>
                <strong>{formatCurrency(subtotal)}</strong>
              </div>
              <div>
                <span>Tax ({Number(form.taxRate) || 0}%)</span>
                <strong>{formatCurrency(taxAmount)}</strong>
              </div>
              <div className="invoice-grand-total">
                <span>Total Amount</span>
                <strong>{formatCurrency(totalAmount)}</strong>
              </div>
            </div>

            <div className="invoice-form-actions">
              <button
                type="button"
                className="invoice-cancel-btn"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="invoice-save-btn"
                disabled={saving}
              >
                {saving
                  ? "Saving..."
                  : editingId
                    ? "Update Invoice"
                    : "Create Invoice"}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="invoice-card invoice-list-card">
        <div className="invoice-list-heading">
          <div>
            <h2>Invoice History</h2>
            <p>View and manage all your invoices.</p>
          </div>

          <input
            className="invoice-search"
            placeholder="Search invoice or client..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="invoice-filters">
          {["All", "Draft", "Pending", "Paid", "Overdue"].map((status) => (
            <button
              key={status}
              className={filter === status ? "active" : ""}
              onClick={() => setFilter(status)}
            >
              {status}
            </button>
          ))}
        </div>

        {filteredInvoices.length === 0 ? (
          <div className="invoice-empty">
            <h3>No invoices found</h3>
            <p>Create an invoice to start tracking your payments.</p>
          </div>
        ) : (
          <div className="invoice-table-wrapper">
            <table className="invoice-table">
              <thead>
                <tr>
                  <th>Invoice</th>
                  <th>Client</th>
                  <th>Project</th>
                  <th>Issue Date</th>
                  <th>Due Date</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredInvoices.map((invoice) => (
                  <tr key={invoice._id}>
                    <td className="invoice-number-cell">
                      {invoice.invoiceNumber}
                    </td>
                    <td>
                      {invoice.client?.name || invoice.client?.company || "Unknown"}
                    </td>
                    <td>{invoice.project?.title || "—"}</td>
                    <td>{formatDate(invoice.issueDate)}</td>
                    <td>{formatDate(invoice.dueDate)}</td>
                    <td className="invoice-amount-cell">
                      {formatCurrency(invoice.totalAmount)}
                    </td>
                    <td>
                      <span
                        className={`invoice-status ${invoice.status?.toLowerCase()}`}
                      >
                        {invoice.status}
                      </span>
                    </td>
                    <td>
                      <div className="invoice-actions">
                        <button
                          className="invoice-edit-btn"
                          onClick={() => openEditForm(invoice)}
                        >
                          Edit
                        </button>

                        {invoice.status !== "Paid" && (
                          <button
                            className="invoice-paid-btn"
                            onClick={() => changeStatus(invoice, "Paid")}
                          >
                            Mark Paid
                          </button>
                        )}

                        <button
                          className="invoice-delete-btn"
                          onClick={() => deleteInvoice(invoice._id)}
                        >
                          Delete
                        </button>

                        <button
  className="invoice-download-btn"
  onClick={() => downloadInvoicePDF(invoice._id)}
>
  Download PDF
</button>


                      </div>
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

export default Invoices;
