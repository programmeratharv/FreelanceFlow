
const express = require("express");
const router = express.Router();

const Task = require("../models/Task");
const Project = require("../models/Project");


router.get("/", async (req, res) => {
  try {
    const tasks = await Task.find({
      user: req.user.id,
    })
      .populate("project", "title status")
      .sort({ createdAt: -1 });

    res.status(200).json(tasks);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});


router.post("/", async (req, res) => {
  try {
    const {
      title,
      description,
      project,
      priority,
      status,
      dueDate,
    } = req.body;

    const existingProject = await Project.findOne({
      _id: project,
      user: req.user.id,
    });

    if (!existingProject) {
      return res.status(404).json({
        message: "Project not found",
      });
    }

    const task = await Task.create({
      title,
      description,
      project,
      priority,
      status,
      dueDate,
      user: req.user.id,
    });

    const populatedTask = await Task.findById(task._id)
      .populate("project", "title status");

    res.status(201).json(populatedTask);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});


router.put("/:id", async (req, res) => {
  try {
    const allowedFields = [
      "title",
      "description",
      "project",
      "priority",
      "status",
      "dueDate",
    ];

    const updates = {};

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    });

    if (updates.project) {
      const existingProject = await Project.findOne({
        _id: updates.project,
        user: req.user.id,
      });

      if (!existingProject) {
        return res.status(404).json({
          message: "Project not found",
        });
      }
    }

    const task = await Task.findOneAndUpdate(
      {
        _id: req.params.id,
        user: req.user.id,
      },
      updates,
      {
        new: true,
        runValidators: true,
      }
    ).populate("project", "title status");

    if (!task) {
      return res.status(404).json({
        message: "Task not found",
      });
    }

    res.status(200).json(task);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});


router.delete("/:id", async (req, res) => {
  try {
    const task = await Task.findOneAndDelete({
      _id: req.params.id,
      user: req.user.id,
    });

    if (!task) {
      return res.status(404).json({
        message: "Task not found",
      });
    }

    res.status(200).json({
      message: "Task deleted successfully",
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
