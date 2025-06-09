import ffmpeg from "fluent-ffmpeg";
import fs from "fs/promises";
import * as math from "mathjs";

export interface RawVideoMeta {
    codec: string;
    duration: string;
    fps: number;
    width: number;
    height: number;
    aspectRatio: string;

    modTime: Date;
    creTime: Date;
    size: number;
    author?: string;
}

/**
 * Helper function to parse frame rate from string fraction
 * @param frameRateString Frame rate as fraction string (e.g. "30000/1001")
 * @returns Calculated frame rate as number
 */
function parseFrameRate(frameRateString: string | undefined): number {
    if (!frameRateString) return 0;

    if (frameRateString.includes("/")) {
        const [numerator, denominator] = frameRateString.split("/").map(Number);
        return denominator ? numerator / denominator : numerator;
    }

    return parseFloat(frameRateString);
}

/**
 * Reads video file metadata and returns it in a structured format
 * @param filePath Path to the video file
 * @returns Promise resolving to RawVideoMeta
 */
export default async function getVideoMetadata(filePath: string): Promise<RawVideoMeta> {
    const stats = await fs.stat(filePath);

    return new Promise((resolve, reject) => {
        ffmpeg.ffprobe(filePath, (err, metadata) => {
            if (err) return reject(new Error(`Failed to probe video: ${err.message}`));

            try {
                const videoStream = metadata.streams.find((stream) => stream.codec_type === "video");
                if (!videoStream) throw new Error("No video stream found in file");

                const width = videoStream.width || 0;
                const height = videoStream.height || 0;
                let aspectRatio = "unknown";

                if (width && height) {
                    if (videoStream.display_aspect_ratio) aspectRatio = videoStream.display_aspect_ratio;
                    else {
                        const divisor = math.gcd(width, height);
                        aspectRatio = `${width / divisor}:${height / divisor}`;
                    }
                }

                const result: RawVideoMeta = {
                    codec: videoStream.codec_name || "unknown",
                    duration: metadata.format.duration?.toString() || "0",
                    fps: parseFrameRate(videoStream.r_frame_rate),
                    modTime: stats.mtime,
                    creTime: stats.birthtime || stats.ctime,
                    size: stats.size,
                    width,
                    height,
                    aspectRatio,
                };

                if (metadata.format.tags?.author) result.author = String(metadata.format.tags.author);
                else if (metadata.format.tags?.ARTIST) result.author = String(metadata.format.tags.ARTIST);

                resolve(result);
            } catch (parseError) {
                reject(new Error(`Failed to parse video metadata: ${parseError instanceof Error ? parseError.message : String(parseError)}`));
            }
        });
    });
}
