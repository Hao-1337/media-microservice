import multer from "multer";
import fs from "fs";
import path from "path";
import CrossPlatformVariable from "./docker-resolve.js";

const uploadDir = CrossPlatformVariable.uploadTempFolder;
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

const storage = multer.diskStorage({
    destination: (_, __, cb) => {
        cb(null, uploadDir);
    },
    filename: (_, file, cb) => {
        const uniqueName = "temp_" + Date.now() + path.extname(file.originalname);
        cb(null, uniqueName);
    },
});

const upload = multer({
    storage,
    limits: {
        fileSize: 1024 * 1024 * 1024, // 1GB limit
        fieldSize: 1 * 1024 * 1024,
        parts: 10,
    },
});
export default upload;
