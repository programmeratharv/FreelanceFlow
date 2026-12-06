
const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

const Project = require("../models/Project");
const Client = require("../models/Client");
const TimeEntry = require("../models/TimeEntry");

// Calculate budget usage from completed time entries
const addBudgetMetrics = async (projects, userId) => {
  const timeTotals = await TimeEntry.aggregate([
    {
      $match: {
        user: new mongoose.Types.ObjectId(userId),
        endTime: { $ne: null },
        duration: { $gt: 0 },
      },
    },
    {
      $group: {
        _id: "$project",
        totalSeconds: { $sum: "$duration" },
      },
    },
  ]);

  const totalsMap = new Map(
    timeTotals.map((item) => [
      item._id.toString(),
      item.totalSeconds,
    ])
  );

  return projects.map((project) => {
    const data = project.toObject();

    const totalSeconds =
      totalsMap.get(project._id.toString()) || 0;

    const trackedHours = totalSeconds / 3600;
    const hourlyRate = Number(project.client?.hourlyRate || 0);
    const budget = Number(project.budget || 0);

    const budgetUsed =
      Math.round(trackedHours * hourlyRate * 100) / 100;

    const remainingBudget =
      Math.round((budget - budgetUsed) * 100) / 100;

    const budgetUtilization =
      budget > 0
        ? Math.round((budgetUsed / budget) * 10000) / 100
        : 0;

    return {
      ...data,
      trackedSeconds: totalSeconds,
      trackedHours: Math.round(trackedHours * 100) / 100,
      hourlyRate,
      budgetUsed,
      remainingBudget,
      budgetUtilization,
    };
  });
};

// GET: Fetch all projects with budget metrics
router.get("/", async (req, res) => {
  try {
    const projects = await Project.find({
      user: req.user.id,
    })
      .populate("client", "name company hourlyRate")
      .sort({ createdAt: -1 });

    const projectsWithMetrics = await addBudgetMetrics(
      projects,
      req.user.id
    );

    res.status(200).json(projectsWithMetrics);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST: Create a new project
router.post("/", async (req, res) => {
  try {
    const {
      title,
      description,
      client,
      status,
      startDate,
      dueDate,
      budget,
    } = req.body;

    const existingClient = await Client.findOne({
      _id: client,
      user: req.user.id,
    });

    if (!existingClient) {
      return res.status(404).json({
        message: "Client not found",
      });
    }

    const project = await Project.create({
      title,
      description,
      client,
      status,
      startDate,
      dueDate,
      budget,
      user: req.user.id,
    });

    const populatedProject = await Project.findOne({
      _id: project._id,
      user: req.user.id,
    }).populate("client", "name company hourlyRate");

    const [projectWithMetrics] = await addBudgetMetrics(
      [populatedProject],
      req.user.id
    );

    res.status(201).json(projectWithMetrics);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// PUT: Update a project
router.put("/:id", async (req, res) => {
  try {
    const {
      title,
      description,
      client,
      status,
      startDate,
      dueDate,
      budget,
    } = req.body;

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "Invalid project ID",
      });
    }

    if (client) {
      const existingClient = await Client.findOne({
        _id: client,
        user: req.user.id,
      });

      if (!existingClient) {
        return res.status(404).json({
          message: "Client not found",
        });
      }
    }

    const project = await Project.findOneAndUpdate(
      {
        _id: req.params.id,
        user: req.user.id,
      },
      {
        title,
        description,
        client,
        status,
        startDate,
        dueDate,
        budget,
      },
      {
        new: true,
        runValidators: true,
      }
    ).populate("client", "name company hourlyRate");

    if (!project) {
      return res.status(404).json({
        message: "Project not found",
      });
    }

    const [projectWithMetrics] = await addBudgetMetrics(
      [project],
      req.user.id
    );

    res.status(200).json(projectWithMetrics);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// DELETE: Delete a project
router.delete("/:id", async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        message: "Invalid project ID",
      });
    }

    const project = await Project.findOneAndDelete({
      _id: req.params.id,
      user: req.user.id,
    });

    if (!project) {
      return res.status(404).json({
        message: "Project not found",
      });
    }

    res.status(200).json({
      message: "Project deleted successfully",
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
