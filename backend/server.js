
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const connectDB = require("./config/db");

const authRoutes = require("./routes/authRoutes");
const clientRoutes = require("./routes/clientRoutes");
const protect = require("./middleware/authMiddleware");

const app = express();
const projectRoutes = require("./routes/projectRoutes");
const taskRoutes = require("./routes/taskRoutes");
const timeRoutes = require("./routes/timeRoutes");
const invoiceRoutes = require("./routes/invoiceRoutes");
const sampleDataRoutes = require("./routes/sampleDataRoutes");

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.send("FreelanceFlow API is running!");
});

app.use("/api/auth", authRoutes);

app.use("/api/clients", protect, clientRoutes);

app.use("/api/projects", protect, projectRoutes);

app.use("/api/tasks", protect, taskRoutes);

app.use("/api/time", protect, timeRoutes);

app.use("/api/invoices", protect, invoiceRoutes);
app.use("/api/sample-data", protect, sampleDataRoutes);

const startServer = async () => {
  try {
    await connectDB();

    const PORT = process.env.PORT || 5000;

    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
  }
};

startServer();
