import express from "express";
import path from "path";
import cors from "cors";
import colors from "colors";
import upload from "./multipart-upload.js";
import Logger from "./utils/logger.js";
import crypto from "crypto";
import dotenv from "dotenv";
import JobManager from "./job-manager.js";
import bundleHandler from "./bundler-handler.js";
import url from "url";
import os from "node:os";

const __filename = url.fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataFolder = os.platform() === "linux" ? path.resolve("/.uploads") : path.resolve("./.uploads");

dotenv.config();

colors.enable();
Logger.setLogFilePath(path.resolve(__dirname, os.platform() === "linux" ? path.resolve("/logs/ms-media-access.log") : "../ms-media-access.log"));

const app = express();
const manager = new JobManager(bundleHandler);

app.use(
    cors({
        methods: ["POST", "PUT"],
        allowedHeaders: ["Content-Type"],
        credentials: true,
    })
);

app.post("/upload", upload.single("file"), (req, res) => {
    Logger.info("Request from: @", JSON.stringify(req.headers));

    const userId = req.body.userId;
    const fileName = req.body.originalFileName;

    if (!userId) {
        res.status(406).json({ error: "User ID is not provided!" });
        Logger.error("Invalid post request, skipping...");
        return;
    }

    if (!req.file) {
        res.status(406).json({ error: "No file uploaded" });
        Logger.error("Invalid post request, skipping...");
        return;
    }

    const jobId = crypto.createHmac("sha512", process.env.PRIVATE_KEY!).update(req.file.filename).digest("hex");

    const filePath = path.resolve(dataFolder, req.file.filename);
    setImmediate(() => manager.enqueue(jobId, userId, filePath, fileName));

    res.json({
        message: "File process started!",
        filename: fileName,
        jobId,
    });
});

app.get("/status/:jobId", (req, res) => {
    const job = manager.getJobInfo(req.params.jobId);
    if (!job) return void res.status(404).json({ error: "Job not found" });

    res.json({
        jobId: req.params.jobId,
        status: job.status,
    });
});

app.get("/", (_req, res) => {
    res.status(403).json({ error: "REST API, HOW YOU CAN GET THERE" });
    console.error("Someone is trying to request a malformed data!");
});

app.get("/*wildcard", (_req, res) => {
    res.status(403).json({ error: "REST API, HOW YOU CAN GET THERE" });
    console.error("Someone is trying to request a malformed data!");
});

const PORT = 8069;
app.listen(PORT, () => {
    console.log(`Server listening on http://localhost:${PORT}`);
});
