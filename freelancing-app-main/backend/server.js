require("dotenv").config();

const express = require("express");
const cors = require("cors");

const { mongoose, connectDb, isDbReady } = require("./db");

const authRoutes = require("./routes/auth");
const userMiddleware = require("./middleware/authMiddleware");
const projectRoutes = require("./routes/project");

const app = express();

// Middlewares
app.use(express.json());
app.use(cors());
app.use("/auth", authRoutes);
app.use("/", projectRoutes);

// Test route
app.get('/', function (req, res) {
    res.send("API is running...")
})

app.get("/me", userMiddleware, function (req, res) {
    res.json({
        message: "Authenticated",
        user: req.user
    });
});

app.get("/health", function (req, res) {
    res.json({
        ok: true,
        dbReady: isDbReady(),
        mongooseReadyState: mongoose.connection.readyState
    });
});

// mongoose connection
if (!process.env.MONGO_URL) {
    console.log("Missing MONGO_URL in backend/.env. Database features (signup/login/projects) will fail.");
} else {
    connectDb()
        .then(function () {
            if (isDbReady()) {
                console.log("MongoDB connected");
            } else {
                console.log("MongoDB not connected (check MONGO_URL / network access).");
            }
        })
        .catch(function (err) {
            console.log("MongoDB connection error:", err);
        });
}

const PORT = process.env.PORT || 3000;

app.listen(PORT, function () {
    console.log(`Server running on ${PORT}`)
});