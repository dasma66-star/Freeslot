const express = require("express");
const cors = require("cors");
const path = require("path");

const app = express();
app.use(cors());
app.use(express.json());

const clientDirectory = path.join(__dirname, "..", "client");
app.use(express.static(clientDirectory));

app.get("/api", (req, res) => {
  res.json({ message: "FreeSlot API is running" });
});

app.listen(3000, () => console.log("Server running on http://localhost:3000"));