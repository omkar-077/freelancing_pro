const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const { isDbReady } = require("../db");

const Project = require("../models/project");
const userMiddleware = require("../middleware/authMiddleware");
const Application = require("../models/application");

function ensureDbConnected(res) {
    if (!isDbReady()) {
        res.status(503).json({
            message: "Database is not connected. Please configure MONGO_URL in backend/.env."
        });
        return false;
    }
    return true;
}

// creating/ posting a project as a client
router.post("/projects", userMiddleware, async function (req, res) {
    try {
        if (!ensureDbConnected(res)) {
            return;
        }

        // checking if user is a client
        if (req.user.role !== "client") {
            return res.status(403).json({
                message: "Only clients can create project"
            });
        }

        // getting data from the req body
        const title = req.body.title;
        const description = req.body.description;
        const budget = req.body.budget;

        if (!title || !description || budget === undefined || budget === null) {
            return res.status(400).json({
                message: "title, description and budget are required"
            });
        }

        const budgetNumber = Number(budget);
        if (!Number.isFinite(budgetNumber) || budgetNumber <= 0) {
            return res.status(400).json({
                message: "budget must be a positive number"
            });
        }

        // create project
        const project = new Project({
            title: title,
            description: description,
            budget: budgetNumber,
            clientId: req.user.userId
        });

        // save to DB
        await project.save();

        res.json({
            message: "Project created successfully",
            project: project
        });

    } catch (err) {
        res.status(500).json({
            message: "Error creating project",
            error: err.message
        });
    }
});

// fetching all then projects that have "open" status
router.get("/projects", userMiddleware, async function (req, res) {
    try {
        if (!ensureDbConnected(res)) {
            return;
        }

        const projects = await Project.find({ status: "open" });

        res.json({
            projects: projects
        });

    } catch (err) {
        res.status(500).json({
            message: "Error fetching projects",
            error: err.message
        });
    }
});

// applying to projects as a freelancer
router.post("/apply/:projectId", userMiddleware, async function (req, res) {
    try {
        if (!ensureDbConnected(res)) {
            return;
        }

        // only freelancers allowed
        if (req.user.role !== "freelancer") {
            return res.status(403).json({
                message: "Only freelancers can apply"
            });
        }

        const projectId = req.params.projectId;
        const { proposal } = req.body;

        if (!mongoose.Types.ObjectId.isValid(projectId)) {
            return res.status(400).json({
                message: "Invalid projectId"
            });
        }

        if (!proposal) {
            return res.status(400).json({
                message: "proposal is required"
            });
        }

        const project = await Project.findById(projectId);
        if (!project) {
            return res.status(404).json({
                message: "Project not found"
            });
        }

        // creating application
        const application = new Application({
            projectId: projectId,
            freelancerId: req.user.userId,
            proposal: proposal
        });

        await application.save();

        res.json({
            message: "Applied successfully",
            application: application
        });

    } catch (err) {
        res.status(500).json({
            message: "Error applying",
            error: err.message
        });
    }
});

// fetching the applications as the client
router.get("/applications/:projectId", userMiddleware, async function (req, res) {
    try {
        if (!ensureDbConnected(res)) {
            return;
        }

        if (req.user.role !== "client") {
            return res.status(403).json({
                message: "Only clients can view applications"
            });
        }

        const projectId = req.params.projectId;

        if (!mongoose.Types.ObjectId.isValid(projectId)) {
            return res.status(400).json({
                message: "Invalid projectId"
            });
        }

        // find the project
        const project = await Project.findById(projectId);
        if (!project) {
            return res.status(404).json({
                message: "Project not found"
            });
        }

        // ownership check
        if (project.clientId.toString() !== req.user.userId) {
            return res.status(403).json({
                message: "You are not authorized to view these applications"
            });
        }

        const applications = await Application.find({ projectId })
            .populate("freelancerId", "username");

        res.json({
            applications: applications
        });

    } catch (err) {
        res.status(500).json({
            message: "Error fetching applications",
            error: err.message
        });
    }
});

module.exports = router;