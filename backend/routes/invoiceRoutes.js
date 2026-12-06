
const express = require("express");
const mongoose = require("mongoose");

const Invoice = require("../models/Invoice");
const Client = require("../models/Client");
const Project = require("../models/Project");
const TimeEntry = require("../models/TimeEntry");
const User = require("../models/User");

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


// PRO-ONLY: Authorize PDF invoice download
router.get("/:id/pdf-access", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "Invalid invoice ID.",
      });
    }

    const user = await User.findById(req.user.id).select("plan");

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    if (user.plan !== "pro") {
      return res.status(403).json({
        code: "PRO_PLAN_REQUIRED",
        message:
          "PDF invoice downloads are available only on the Pro plan. Upgrade to Pro to unlock this feature.",
      });
    }

    const invoice = await Invoice.findOne({
      _id: req.params.id,
      user: req.user.id,
    })
      .populate("client", "name company email phone address")
      .populate("project", "title");

    if (!invoice) {
      return res.status(404).json({
        message: "Invoice not found.",
      });
    }

    res.status(200).json(invoice);
  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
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
      .populate("client", "name company email phone address")
      .populate("project", "title");

    if (!invoice) {
      return res.status(404).json({ message: "Invoice not found." });
    }

    res.status(200).json(invoice);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});


// CREATE INVOICE FROM UNBILLED TIME ENTRIES
router.post("/from-time-entries", async (req, res) => {
  try {
    const { client, startDate, endDate, dueDate, taxRate = 18 } = req.body;

    if (
      !mongoose.isValidObjectId(client) ||
      !startDate ||
      !endDate ||
      !dueDate
    ) {
      return res.status(400).json({
        message: "Client, date range and due date are required.",
      });
    }

    const clientDoc = await Client.findOne({
      _id: client,
      user: req.user.id,
    });

    if (!clientDoc) {
      return res.status(404).json({ message: "Client not found." });
    }

    const hourlyRate = Number(clientDoc.hourlyRate || 0);

    if (hourlyRate <= 0) {
      return res.status(400).json({
        message: "Please set this client's hourly rate before invoicing.",
      });
    }

    const start = new Date(`${startDate}T00:00:00.000Z`);
    const end = new Date(`${endDate}T00:00:00.000Z`);
    const due = new Date(`${dueDate}T00:00:00.000Z`);
    const issue = new Date();

    if (
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime()) ||
      Number.isNaN(due.getTime()) ||
      end < start ||
      due < issue
    ) {
      return res.status(400).json({
        message: "Please provide a valid date range and due date.",
      });
    }

    const endExclusive = new Date(end);
    endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);

    const clientProjects = await Project.find({
      client,
      user: req.user.id,
    }).select("_id title");

    const projectIds = clientProjects.map((project) => project._id);

    if (!projectIds.length) {
      return res.status(400).json({
        message: "This client has no projects to bill.",
      });
    }

    const entries = await TimeEntry.find({
      user: req.user.id,
      project: { $in: projectIds },
      startTime: { $gte: start, $lt: endExclusive },
      endTime: { $ne: null },
      duration: { $gt: 0 },
      isBilled: { $ne: true },
    }).populate("project", "title");

    if (!entries.length) {
      return res.status(400).json({
        message: "No unbilled time entries found for this date range.",
      });
    }

    // Group time entries project-wise
    const grouped = {};

    for (const entry of entries) {
      const projectId = entry.project._id.toString();

      if (!grouped[projectId]) {
        grouped[projectId] = {
          project: entry.project._id,
          title: entry.project.title,
          seconds: 0,
          count: 0,
        };
      }

      grouped[projectId].seconds += entry.duration;
      grouped[projectId].count += 1;
    }

    const items = Object.values(grouped).map((group) => {
      const hours = Math.round((group.seconds / 3600) * 100) / 100;

      return {
        description: `Time tracking - ${group.title} (${group.count} entries)`,
        quantity: hours,
        rate: hourlyRate,
      };
    });

    const cleanTaxRate = Number(taxRate);

    if (
      !Number.isFinite(cleanTaxRate) ||
      cleanTaxRate < 0 ||
      cleanTaxRate > 100
    ) {
      return res.status(400).json({ message: "Invalid tax rate." });
    }

    const totals = calculateTotals(items, cleanTaxRate);
    const invoiceNumber = `INV-TIME-${Date.now()}`;

    const invoice = await Invoice.create({
      invoiceNumber,
      client,
      project:
  Object.keys(grouped).length === 1
    ? Object.values(grouped)[0].project
    : null,
      items: items.map(({ description, quantity, rate }) => ({
        description,
        quantity,
        rate,
      })),
      timeEntries: entries.map((entry) => entry._id),
      issueDate: issue,
      dueDate: due,
      taxRate: cleanTaxRate,
      ...totals,
      status: "Pending",
      notes: `Automatically generated from ${entries.length} unbilled time entries.`,
      user: req.user.id,
    });

    // Claim entries only if they are still unbilled.
    const claim = await TimeEntry.updateMany(
      {
        _id: { $in: entries.map((entry) => entry._id) },
        user: req.user.id,
        isBilled: { $ne: true },
      },
      {
        $set: {
          isBilled: true,
          billedInvoice: invoice._id,
        },
      }
    );

    if (claim.modifiedCount !== entries.length) {
      await Invoice.deleteOne({
        _id: invoice._id,
        user: req.user.id,
      });

      // Restore any entries claimed by this request.
      await TimeEntry.updateMany(
        {
          _id: { $in: entries.map((entry) => entry._id) },
          user: req.user.id,
          billedInvoice: invoice._id,
        },
        {
          $set: {
            isBilled: false,
            billedInvoice: null,
          },
        }
      );

      return res.status(409).json({
        message: "Some time entries were already billed. Please try again.",
      });
    }

    res.status(201).json({
      message: "Invoice generated and time entries marked as billed.",
      invoice,
      billedEntries: entries.length,
    });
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
