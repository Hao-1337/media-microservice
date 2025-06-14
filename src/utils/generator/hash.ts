import fs from "fs";
import crypto from "crypto";

/**
 * Calculates the hash of a file using a streaming approach.
 * @param {string} filePath - Path to the file.
 * @param {string} algorithm - Hash algorithm (e.g., 'sha256', 'md5').
 * @returns {Promise<string>} The resulting hex digest.
 */
export default function caculateHashsum(filePath: string, algorithm: string = "sha256"): Promise<string> {
    return new Promise((resolve, reject) => {
        const hash = crypto.createHash(algorithm);
        const stream = fs.createReadStream(filePath);

        stream.on("error", reject);
        hash.on("error", reject);

        stream.on("data", (chunk) => hash.update(chunk));
        stream.on("end", () => resolve(hash.digest("hex")));
    });
}
