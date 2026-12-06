
const express = require("express");
const router = express.Router();

const Client = require("../models/Client");
const Project = require("../models/Project");
const Task = require("../models/Task");
const TimeEntry = require("../models/TimeEntry");
const Invoice = require("../models/Invoice");

// POST: Load sample data for the logged-in user
router.post("/load", async (req, res) => {
  const userId = req.user.id;

  let createdClient = null;
  let createdProject = null;
  let createdTasks = [];
  let createdTimeEntry = null;
  let createdInvoice = null;

  try {
    // Prevent duplicate sample data
    const existingDemoProject = await Project.findOne({
      user: userId,
      title: "FreelanceFlow Demo Project",
    });

    if (existingDemoProject) {
      return res.status(200).json({
        message: "Sample data has already been loaded.",
        alreadyLoaded: true,
      });
    }

    const now = new Date();

    const dateBefore = (days) => {
      const date = new Date(now);
      date.setDate(date.getDate() - days);
      return date;
    };

    const dateAfter = (days) => {
      const date = new Date(now);
      date.setDate(date.getDate() + days);
      return date;
    };

    // Find or create a demo client.
    let client = await Client.findOne({
      user: userId,
      email: `demo.${userId}@freelanceflow.local`,
    });

    if (!client) {
      const clientCount = await Client.countDocuments({
        user: userId,
      });

      if (clientCount < 2) {
        client = await Client.create({
          name: "Aarav Mehta",
          email: `demo.${userId}@freelanceflow.local`,
          phone: "9876543210",
          company: "Bright Solutions",
          hourlyRate: 1000,
          address: "Lucknow, India",
          user: userId,
        });

        createdClient = client;
      } else {
        // Reuse an existing client to respect the Free plan limit.
        client = await Client.findOne({
          user: userId,
        }).sort({ createdAt: 1 });
      }
    }

    if (!client) {
      throw new Error("Unable to find or create a sample client.");
    }

    // Create demo project
    const project = await Project.create({
      title: "FreelanceFlow Demo Project",
      description:
        "A sample website development project demonstrating project and budget tracking.",
      client: client._id,
      status: "In Progress",
      startDate: dateBefore(7),
      dueDate: dateAfter(30),
      budget: 50000,
      user: userId,
    });

    createdProject = project;

    // Create sample tasks
    const tasks = await Task.insertMany([
      {
        title: "Design Dashboard UI",
        description: "Create the dashboard layout and UI components.",
        project: project._id,
        priority: "High",
        status: "Completed",
        dueDate: dateBefore(1),
        user: userId,
      },
      {
        title: "Develop Backend APIs",
        description: "Build and integrate the project APIs.",
        project: project._id,
        priority: "Medium",
        status: "In Progress",
        dueDate: dateAfter(3),
        user: userId,
      },
    ]);

    createdTasks = tasks;

    // Create a completed, unbilled sample time entry
    const startTime = new Date(dateBefore(1));
    startTime.setHours(10, 0, 0, 0);

    const endTime = new Date(startTime);
    endTime.setHours(12, 30, 0, 0);

    const timeEntry = await TimeEntry.create({
      project: project._id,
      task: tasks[0]._id,
      description: "Dashboard UI development",
      startTime,
      endTime,
      duration: 2.5 * 60 * 60,
      isBilled: false,
      billedInvoice: null,
      user: userId,
    });

    createdTimeEntry = timeEntry;

    // Create a separate sample invoice
    const invoiceNumber = `DEMO-${userId}`;

    const subtotal = 50000;
    const taxRate = 18;
    const taxAmount = (subtotal * taxRate) / 100;
    const totalAmount = subtotal + taxAmount;

    const invoice = await Invoice.create({
      invoiceNumber,
      client: client._id,
      project: project._id,
      items: [
        {
          description: "Website Development",
          quantity: 1,
          rate: subtotal,
        },
      ],
      issueDate: dateBefore(1),
      dueDate: dateAfter(14),
      subtotal,
      taxRate,
      taxAmount,
      totalAmount,
      status: "Pending",
      notes: "Sample invoice generated for FreelanceFlow demonstration.",
      user: userId,
    });

    createdInvoice = invoice;

    return res.status(201).json({
      message: "Sample data loaded successfully!",
      alreadyLoaded: false,
      data: {
        client,
        project,
        tasks,
        timeEntry,
        invoice,
      },
    });
  } catch (error) {
    // Clean up partially created sample records if anything fails.
    if (createdInvoice) {
      await Invoice.deleteOne({
        _id: createdInvoice._id,
        user: userId,
      });
    }

    if (createdTimeEntry) {
      await TimeEntry.deleteOne({
        _id: createdTimeEntry._id,
        user: userId,
      });
    }

    if (createdTasks.length) {
      await Task.deleteMany({
        _id: { $in: createdTasks.map((task) => task._id) },
        user: userId,
      });
    }

    if (createdProject) {
      await Project.deleteOne({
        _id: createdProject._id,
        user: userId,
      });
    }

    if (createdClient) {
      await Client.deleteOne({
        _id: createdClient._id,
        user: userId,
      });
    }

    return res.status(500).json({
      message: error.message || "Failed to load sample data.",
    });
  }
});

module.exports = router;
