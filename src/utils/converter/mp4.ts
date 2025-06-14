import ffmpeg from "fluent-ffmpeg";
import fs from "fs";

/**
 * Converts any video file to .mp4 format using ffmpeg.
 *
 * @param inputPath - The full path to the input audio file.
 * @param outputPath - The full path to output audio file.
 * @returns
 */
export default async function mp4Converter(inputPath: string, outputPath: string): Promise<void> {
    return new Promise((resolve, reject) => {
        if (!fs.existsSync(inputPath)) return reject(new Error("Input file does not exist."));

        ffmpeg(inputPath)
            .videoCodec("libx264")
            .audioCodec("libmp3lame")
            .toFormat("mp4")
            .on("end", () => resolve())
            .on("error", (err) => reject(err))
            .save(outputPath);
    });
}
