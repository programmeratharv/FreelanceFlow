
const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

const TimeEntry = require("../models/TimeEntry");
const Project = require("../models/Project");
const Task = require("../models/Task");

// GET: Fetch all time entries
router.get("/", async (req, res) => {
  try {
    const entries = await TimeEntry.find({
      user: req.user.id,
    })
      .populate("project", "title")
      .populate("task", "title")
      .sort({ createdAt: -1 });

    res.status(200).json(entries);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// GET: Fetch active timer
router.get("/active", async (req, res) => {
  try {
    const entry = await TimeEntry.findOne({
      user: req.user.id,
      endTime: null,
    })
      .populate("project", "title")
      .populate("task", "title");

    res.status(200).json(entry);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST: Start timer
router.post("/start", async (req, res) => {
  try {
    const { project, task, description } = req.body;

    if (!mongoose.isValidObjectId(project)) {
      return res.status(400).json({
        message: "Valid project ID is required",
      });
    }

    const existingProject = await Project.findOne({
      _id: project,
      user: req.user.id,
    });

    if (!existingProject) {
      return res.status(404).json({
        message: "Project not found",
      });
    }

    const activeTimer = await TimeEntry.findOne({
      user: req.user.id,
      endTime: null,
    });

    if (activeTimer) {
      return res.status(409).json({
        message: "Stop your current timer first",
      });
    }

    if (task) {
      if (!mongoose.isValidObjectId(task)) {
        return res.status(400).json({
          message: "Invalid task ID",
        });
      }

      const existingTask = await Task.findOne({
        _id: task,
        project,
        user: req.user.id,
      });

      if (!existingTask) {
        return res.status(404).json({
          message: "Task not found in this project",
        });
      }
    }

    const entry = await TimeEntry.create({
      project,
      task: task || null,
      description: description || "",
      startTime: new Date(),
      endTime: null,
      duration: 0,
      user: req.user.id,
    });

    res.status(201).json(entry);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// PUT: Stop timer
router.put("/stop/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid timer ID",
      });
    }

    const entry = await TimeEntry.findOne({
      _id: req.params.id,
      user: req.user.id,
      endTime: null,
    });

    if (!entry) {
      return res.status(404).json({
        message: "Active timer not found",
      });
    }

    const endTime = new Date();

    entry.endTime = endTime;
    entry.duration = Math.max(
      0,
      Math.floor(
        (endTime.getTime() -
          entry.startTime.getTime()) / 1000
      )
    );

    await entry.save();

    res.status(200).json(entry);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST: Add manual time entry
router.post("/manual", async (req, res) => {
  try {
    const {
      project,
      task,
      description,
      startTime,
      endTime,
    } = req.body;

    if (!mongoose.isValidObjectId(project)) {
      return res.status(400).json({
        message: "Valid project ID is required",
      });
    }

    const existingProject = await Project.findOne({
      _id: project,
      user: req.user.id,
    });

    if (!existingProject) {
      return res.status(404).json({
        message: "Project not found",
      });
    }

    if (task) {
      if (!mongoose.isValidObjectId(task)) {
        return res.status(400).json({
          message: "Invalid task ID",
        });
      }

      const existingTask = await Task.findOne({
        _id: task,
        project,
        user: req.user.id,
      });

      if (!existingTask) {
        return res.status(404).json({
          message: "Task not found in this project",
        });
      }
    }

    const start = new Date(startTime);
    const end = new Date(endTime);

    if (
      !startTime ||
      !endTime ||
      Number.isNaN(start.getTime()) ||
      Number.isNaN(end.getTime()) ||
      end <= start ||
      end > new Date()
    ) {
      return res.status(400).json({
        message: "Provide a valid past time range",
      });
    }

    const duration = Math.floor(
      (end.getTime() - start.getTime()) / 1000
    );

    const entry = await TimeEntry.create({
      project,
      task: task || null,
      description: description || "",
      startTime: start,
      endTime: end,
      duration,
      user: req.user.id,
    });

    res.status(201).json(entry);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// DELETE: Remove a completed time entry
router.delete("/:id", async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: "Invalid time entry ID",
      });
    }

    const entry = await TimeEntry.findOneAndDelete({
      _id: req.params.id,
      user: req.user.id,
      endTime: { $ne: null },
    });

    if (!entry) {
      return res.status(404).json({
        message: "Completed time entry not found",
      });
    }

    res.status(200).json({
      message: "Time entry deleted successfully",
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
