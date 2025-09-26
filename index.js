import express from "express";
import mysql from "mysql2/promise";
import dotenv from "dotenv";
import cors from "cors";

dotenv.config();

const app = express();
app.use(express.json());

// Configure CORS to allow requests from your front-end
app.use(cors({
  origin: 'http://localhost:5173'
}));

const isProduction = process.env.NODE_ENV === "production";

// MySQL connection pool
const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: process.env.DB_PORT,
  // Use SSL in production, but not for local development
  ssl: isProduction ? { rejectUnauthorized: false } : false,
});

// Ensure table exists
async function initDB() {
  try {
    const connection = await pool.getConnection();
    console.log("🎉 Connected to database successfully!");
    await connection.execute(`
      CREATE TABLE IF NOT EXISTS todo (
        id INT AUTO_INCREMENT PRIMARY KEY,
        task TEXT NOT NULL
      )
    `);
    connection.release();
    return true;
  } catch (err) {
    console.error("❌ Could not connect to the database.", err);
    return false;
  }
}

// Add Task
app.post("/tasks", async (req, res) => {
  try {
    const { task } = req.body;
    if (!task) return res.status(400).json({ error: "Task is required" });

    const [result] = await pool.execute(
      "INSERT INTO todo (task) VALUES (?)",
      [task]
    );
    res.json({ id: result.insertId, task });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to add task" });
  }
});

// Remove Task
app.delete("/tasks/:id", async (req, res) => {
  try {
    const { id } = req.params;
    await pool.execute("DELETE FROM todo WHERE id = ?", [id]);
    res.json({ message: "Task removed" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to remove task" });
  }
});

// Get all Tasks
app.get("/tasks", async (req, res) => {
  try {
    const [rows] = await pool.execute("SELECT * FROM todo ORDER BY id DESC");
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch tasks" });
  }
});

async function startServer() {
  const dbReady = await initDB();
  if (dbReady) {
    const port = process.env.PORT || 5000;
    app.listen(port, () => {
      console.log(`🚀 Server running on port ${port}`);
    });
  } else {
    process.exit(1); // Exit if DB connection fails
  }
}

startServer();
