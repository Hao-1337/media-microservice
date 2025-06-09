import ffmpeg from "fluent-ffmpeg";
import fs from "fs/promises";
import path from "path";
import * as math from "mathjs";

export interface RawImageMeta {
    format: string;
    width: number;
    height: number;
    aspectRatio: string;
    modTime: Date;
    creTime: Date;
    size: number;
    author?: string;
    exif?: Record<string, string>;
}

/**
 * Reads image file metadata and returns it in a structured format
 * @param filePath Path to the image file
 * @returns Promise resolving to RawImageMeta
 */
export default async function getImageMetadata(filePath: string): Promise<RawImageMeta> {
    filePath = path.resolve(filePath);
    const stats = await fs.stat(filePath);

    return new Promise((resolve, reject) => {
        ffmpeg.ffprobe(filePath, (err, metadata) => {
            if (err) return reject(new Error(`Failed to probe image: ${err.message}`));

            try {
                const imageStream = metadata.streams.find((stream) => stream.codec_type === "video" || stream.codec_type === "image");

                if (!imageStream) throw new Error("No image stream found in file");

                const width = imageStream.width || 0;
                const height = imageStream.height || 0;

                let aspectRatio = "unknown";
                if (width && height) {
                    if (imageStream.display_aspect_ratio) aspectRatio = imageStream.display_aspect_ratio;
                    else {
                        const divisor = math.gcd(width, height);
                        aspectRatio = `${width / divisor}:${height / divisor}`;
                    }
                }

                let exifData: Record<string, string> | undefined = void 0;
                if (imageStream.tags)
                    exifData = Object.entries(imageStream.tags)
                        .filter(([key]) => key.toUpperCase() === key)
                        .reduce((acc, [key, value]) => {
                            acc[key] = value as string;
                            return acc;
                        }, {} as Record<string, string>);

                const result: RawImageMeta = {
                    format: metadata.format.format_name || "unknown",
                    width,
                    height,
                    aspectRatio,
                    modTime: stats.mtime,
                    creTime: stats.birthtime || stats.ctime,
                    size: stats.size,
                    exif: exifData,
                };

                if (metadata.format.tags?.author) result.author = String(metadata.format.tags.author);
                else if (metadata.format.tags?.ARTIST) result.author = String(metadata.format.tags.ARTIST);
                else if (exifData?.ARTIST) result.author = exifData.ARTIST;

                resolve(result);
            } catch (parseError) {
                reject(new Error(`Failed to parse image metadata: ${parseError instanceof Error ? parseError.message : String(parseError)}`));
            }
        });
    });
}
