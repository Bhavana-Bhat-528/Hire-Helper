import express from "express";
import cors from "cors";
import "dotenv/config";
import connectDB from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";

import taskRoutes from "./routes/taskRoutes.js";
import providerRoutes from "./routes/providerRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import { seedDatabaseIfEmpty } from "./utils/seedData.js";

const app = express();

app.use(cors());
app.use(express.json());

// Connect Database and Seed Initial Data if empty
connectDB().then(() => {
  seedDatabaseIfEmpty();
}).catch(err => {
  console.error("Database connection failed on startup:", err);
});

// API Routes
app.use("/api/auth",authRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/providers", providerRoutes);
app.use("/api/users", userRoutes);
app.use("/api/notifications", notificationRoutes);

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", message: "Hire-Helper API is active and healthy" });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server is listening to port number ${PORT}`);
});