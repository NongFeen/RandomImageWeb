const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = 3000;

// Middleware
app.use(express.json());
app.use(express.static(__dirname)); // Serve static files

// Create logs directory if it doesn't exist
const logsDir = path.join(__dirname, "logs");
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir);
}

// API endpoint to log a spin/winner
app.post("/api/log", (req, res) => {
  try {
    const { displayText, pictureName, spinDuration, timestamp } = req.body;

    // Create today's log file (CSV format)
    const today = new Date().toISOString().split("T")[0]; // YYYY-MM-DD
    const csvLogFile = path.join(logsDir, `log_${today}.csv`);

    // Escape CSV values (handle commas, quotes, newlines)
    const escapeCSV = (str) => {
      if (str.includes(",") || str.includes('"') || str.includes("\n")) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    // Format CSV entry
    const csvEntry = `${escapeCSV(timestamp)},${escapeCSV(displayText)},${escapeCSV(pictureName)},${spinDuration}\n`;

    // Check if file exists to add headers
    if (!fs.existsSync(csvLogFile)) {
      const headers = `Timestamp,Winner,Picture,Duration(s)\n`;
      fs.writeFileSync(csvLogFile, headers);
    }

    // Append to CSV file
    fs.appendFileSync(csvLogFile, csvEntry);

    // Also save to a comprehensive JSON log for data analysis
    const jsonLogFile = path.join(logsDir, `spin_data_${today}.json`);
    let jsonData = [];

    if (fs.existsSync(jsonLogFile)) {
      jsonData = JSON.parse(fs.readFileSync(jsonLogFile, "utf8"));
    }

    jsonData.push({
      timestamp: timestamp,
      displayText: displayText,
      pictureName: pictureName,
      spinDuration: spinDuration,
      clientTime: new Date().toLocaleString(),
    });

    fs.writeFileSync(jsonLogFile, JSON.stringify(jsonData, null, 2));

    res.json({ success: true, message: "Log saved" });
  } catch (error) {
    console.error("Error logging:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// API endpoint to get all logs
app.get("/api/logs", (req, res) => {
  try {
    const files = fs.readdirSync(logsDir);
    const logs = files
      .filter((f) => f.startsWith("log_"))
      .map((f) => ({
        file: f,
        path: `/logs/${f}`,
      }))
      .sort()
      .reverse();

    res.json({ success: true, logs });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// API endpoint to download all logs as CSV
app.get("/api/download-logs", (req, res) => {
  try {
    const files = fs.readdirSync(logsDir);
    const csvFiles = files
      .filter((f) => f.startsWith("log_"))
      .sort()
      .reverse();

    if (csvFiles.length === 0) {
      return res.json({ success: false, error: "No logs found" });
    }

    // Combine all CSV files
    let combinedCSV = "Timestamp,Winner,Picture,Duration(s)\n";
    let dataCount = 0;

    csvFiles.forEach((f) => {
      const content = fs.readFileSync(path.join(logsDir, f), "utf8");
      const lines = content.split("\n").filter((line) => line.trim());
      // Skip the header line for each file
      lines.forEach((line, index) => {
        if (index > 0) {
          // Skip header
          combinedCSV += line + "\n";
          dataCount++;
        }
      });
    });

    res.setHeader("Content-Type", "text/csv;charset=utf-8;");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename=all_logs_${new Date().toISOString().split("T")[0]}.csv`,
    );
    res.send(combinedCSV);
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`🎰 Slot Machine server running at http://localhost:${PORT}`);
  console.log(`📁 Logs saved to: ${logsDir}`);
});
