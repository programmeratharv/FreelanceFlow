
const express = require("express");
const router = express.Router();

const Client = require("../models/Client");
const User = require("../models/User");

// GET: Fetch all clients
router.get("/", async (req, res) => {
  try {
    const clients = await Client.find({
      user: req.user.id,
    }).sort({ createdAt: -1 });

    res.status(200).json(clients);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// POST: Create a new client with Free plan limit
router.post("/", async (req, res) => {
  try {
    const {
      name,
      email,
      phone,
      company,
      hourlyRate,
      address,
    } = req.body;

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        message: "User not found.",
      });
    }

    // Free users can create a maximum of 2 clients
    if (user.plan === "free") {
      const clientCount = await Client.countDocuments({
        user: req.user.id,
      });

      if (clientCount >= 2) {
        return res.status(403).json({
          code: "CLIENT_LIMIT_REACHED",
          message:
            "Free plan allows a maximum of 2 clients. Upgrade to Pro for unlimited clients.",
        });
      }
    }

    const client = await Client.create({
      name,
      email,
      phone,
      company,
      hourlyRate,
      address,
      user: req.user.id,
    });

    res.status(201).json(client);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// PUT: Update a client
router.put("/:id", async (req, res) => {
  try {
    const client = await Client.findOneAndUpdate(
      {
        _id: req.params.id,
        user: req.user.id,
      },
      req.body,
      {
        new: true,
        runValidators: true,
      }
    );

    if (!client) {
      return res.status(404).json({
        message: "Client not found",
      });
    }

    res.status(200).json(client);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// DELETE: Delete a client
router.delete("/:id", async (req, res) => {
  try {
    const client = await Client.findOneAndDelete({
      _id: req.params.id,
      user: req.user.id,
    });

    if (!client) {
      return res.status(404).json({
        message: "Client not found",
      });
    }

    res.status(200).json({
      message: "Client deleted successfully",
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
