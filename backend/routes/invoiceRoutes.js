
const express = require("express");
const mongoose = require("mongoose");

const Invoice = require("../models/Invoice");
const Client = require("../models/Client");
const Project = require("../models/Project");

const router = express.Router();

// Helper: calculate invoice totals on the server
const calculateTotals = (items, taxRate = 0) => {
  const subtotal = items.reduce(
    (sum, item) => sum + item.quantity * item.rate,
    0
  );

  const taxAmount = (subtotal * taxRate) / 100;
  const totalAmount = subtotal + taxAmount;

  return { subtotal, taxAmount, totalAmount };
};

// GET all invoices
router.get("/", async (req, res) => {
  try {
    const invoices = await Invoice.find({ user: req.user.id })
      .populate("client", "name company")
      .populate("project", "title")
      .sort({ createdAt: -1 });

    const now = new Date();

    for (const invoice of invoices) {
      if (
        invoice.status === "Pending" &&
        new Date(invoice.dueDate) < now
      ) {
        invoice.status = "Overdue";
        await invoice.save();
      }
    }

    res.status(200).json(invoices);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET single invoice
router.get("/:id", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid invoice ID." });
    }

    const invoice = await Invoice.findOne({
      _id: req.params.id,
      user: req.user.id,
    })
      .populate("client", "name company email")
      .populate("project", "title");

    if (!invoice) {
      return res.status(404).json({ message: "Invoice not found." });
    }

    res.status(200).json(invoice);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// CREATE invoice
router.post("/", async (req, res) => {
  try {
    const {
      invoiceNumber,
      client,
      project,
      items,
      issueDate,
      dueDate,
      taxRate = 0,
      status = "Pending",
      notes = "",
    } = req.body;

    if (!invoiceNumber || !client || !dueDate || !items?.length) {
      return res.status(400).json({
        message: "Invoice number, client, due date and items are required.",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(client)) {
      return res.status(400).json({ message: "Invalid client ID." });
    }

    if (project && !mongoose.Types.ObjectId.isValid(project)) {
      return res.status(400).json({ message: "Invalid project ID." });
    }

    if (
      !Array.isArray(items) ||
      items.some(
        (item) =>
          !item.description?.trim() ||
          !Number.isFinite(Number(item.quantity)) ||
          Number(item.quantity) < 1 ||
          !Number.isFinite(Number(item.rate)) ||
          Number(item.rate) < 0
      )
    ) {
      return res.status(400).json({
        message: "Please provide valid invoice items.",
      });
    }

    if (!Number.isFinite(Number(taxRate)) || taxRate < 0 || taxRate > 100) {
      return res.status(400).json({ message: "Tax rate must be between 0 and 100." });
    }

    const clientExists = await Client.findOne({
      _id: client,
      user: req.user.id,
    });

    if (!clientExists) {
      return res.status(404).json({ message: "Client not found." });
    }

    if (project) {
      const projectExists = await Project.findOne({
        _id: project,
        user: req.user.id,
      });

      if (!projectExists) {
        return res.status(404).json({ message: "Project not found." });
      }
    }

    const validStatuses = ["Draft", "Pending", "Paid"];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({ message: "Invalid invoice status." });
    }

    const parsedDueDate = new Date(dueDate);

    if (Number.isNaN(parsedDueDate.getTime())) {
      return res.status(400).json({ message: "Invalid due date." });
    }

    const parsedIssueDate = issueDate ? new Date(issueDate) : new Date();

    if (Number.isNaN(parsedIssueDate.getTime())) {
      return res.status(400).json({ message: "Invalid issue date." });
    }

    if (parsedDueDate < parsedIssueDate) {
      return res.status(400).json({
        message: "Due date cannot be before issue date.",
      });
    }

    const existingInvoice = await Invoice.findOne({
      invoiceNumber: invoiceNumber.trim(),
      user: req.user.id,
    });

    if (existingInvoice) {
      return res.status(409).json({
        message: "Invoice number already exists.",
      });
    }

    const cleanItems = items.map((item) => ({
      description: item.description.trim(),
      quantity: Number(item.quantity),
      rate: Number(item.rate),
    }));

    const rate = Number(taxRate);
    const totals = calculateTotals(cleanItems, rate);

    const invoice = await Invoice.create({
      invoiceNumber: invoiceNumber.trim(),
      client,
      project: project || null,
      items: cleanItems,
      issueDate: parsedIssueDate,
      dueDate: parsedDueDate,
      taxRate: rate,
      ...totals,
      status,
      notes,
      user: req.user.id,
    });

    res.status(201).json(invoice);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Invoice number already exists.",
      });
    }

    res.status(500).json({ message: error.message });
  }
});

// UPDATE invoice
router.put("/:id", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid invoice ID." });
    }

    const invoice = await Invoice.findOne({
      _id: req.params.id,
      user: req.user.id,
    });

    if (!invoice) {
      return res.status(404).json({ message: "Invoice not found." });
    }

    const {
      invoiceNumber,
      client,
      project,
      items,
      issueDate,
      dueDate,
      taxRate,
      status,
      notes,
    } = req.body;

    if (invoiceNumber !== undefined) {
      if (!invoiceNumber.trim()) {
        return res.status(400).json({ message: "Invoice number is required." });
      }

      const duplicate = await Invoice.findOne({
        invoiceNumber: invoiceNumber.trim(),
        user: req.user.id,
        _id: { $ne: invoice._id },
      });

      if (duplicate) {
        return res.status(409).json({
          message: "Invoice number already exists.",
        });
      }

      invoice.invoiceNumber = invoiceNumber.trim();
    }

    if (client !== undefined) {
      const clientExists = await Client.findOne({
        _id: client,
        user: req.user.id,
      });

      if (!clientExists) {
        return res.status(404).json({ message: "Client not found." });
      }

      invoice.client = client;
    }

    if (project !== undefined) {
      if (project) {
        const projectExists = await Project.findOne({
          _id: project,
          user: req.user.id,
        });

        if (!projectExists) {
          return res.status(404).json({ message: "Project not found." });
        }
      }

      invoice.project = project || null;
    }

    if (items !== undefined) {
      if (
        !Array.isArray(items) ||
        items.length === 0 ||
        items.some(
          (item) =>
            !item.description?.trim() ||
            !Number.isFinite(Number(item.quantity)) ||
            Number(item.quantity) < 1 ||
            !Number.isFinite(Number(item.rate)) ||
            Number(item.rate) < 0
        )
      ) {
        return res.status(400).json({
          message: "Please provide valid invoice items.",
        });
      }

      invoice.items = items.map((item) => ({
        description: item.description.trim(),
        quantity: Number(item.quantity),
        rate: Number(item.rate),
      }));
    }

    if (taxRate !== undefined) {
      if (!Number.isFinite(Number(taxRate)) || taxRate < 0 || taxRate > 100) {
        return res.status(400).json({ message: "Invalid tax rate." });
      }

      invoice.taxRate = Number(taxRate);
    }

    if (issueDate !== undefined) {
      const date = new Date(issueDate);

      if (Number.isNaN(date.getTime())) {
        return res.status(400).json({ message: "Invalid issue date." });
      }

      invoice.issueDate = date;
    }

    if (dueDate !== undefined) {
      const date = new Date(dueDate);

      if (Number.isNaN(date.getTime())) {
        return res.status(400).json({ message: "Invalid due date." });
      }

      invoice.dueDate = date;
    }

    if (invoice.dueDate < invoice.issueDate) {
      return res.status(400).json({
        message: "Due date cannot be before issue date.",
      });
    }

    if (status !== undefined) {
      if (!["Draft", "Pending", "Paid"].includes(status)) {
        return res.status(400).json({ message: "Invalid invoice status." });
      }

      invoice.status = status;
    }

    if (notes !== undefined) {
      invoice.notes = notes;
    }

    const totals = calculateTotals(invoice.items, invoice.taxRate);

    invoice.subtotal = totals.subtotal;
    invoice.taxAmount = totals.taxAmount;
    invoice.totalAmount = totals.totalAmount;

    await invoice.save();

    res.status(200).json(invoice);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: "Invoice number already exists.",
      });
    }

    res.status(500).json({ message: error.message });
  }
});

// DELETE invoice
router.delete("/:id", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: "Invalid invoice ID." });
    }

    const invoice = await Invoice.findOneAndDelete({
      _id: req.params.id,
      user: req.user.id,
    });

    if (!invoice) {
      return res.status(404).json({ message: "Invoice not found." });
    }

    res.status(200).json({ message: "Invoice deleted successfully." });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
