
const express = require("express");
const router = express.Router();

const Project = require("../models/Project");
const Client = require("../models/Client");

// GET: Fetch all projects
router.get("/", async (req, res) => {
  try {
    const projects = await Project.find({
      user: req.user.id,
    })
      .populate("client", "name company")
      .sort({ createdAt: -1 });

    res.status(200).json(projects);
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

    const populatedProject = await Project.findById(project._id)
      .populate("client", "name company");

    res.status(201).json(populatedProject);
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
    ).populate("client", "name company");

    if (!project) {
      return res.status(404).json({
        message: "Project not found",
      });
    }

    res.status(200).json(project);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// DELETE: Delete a project
router.delete("/:id", async (req, res) => {
  try {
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
