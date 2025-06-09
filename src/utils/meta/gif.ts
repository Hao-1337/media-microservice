import fs from "fs/promises";
import { GifReader } from "omggif";

export interface RawGifMeta {
    width: number;
    height: number;
    frames: number;
    duration: number;
    frameDelays: number[];
    loopCount: number;
    colorDepth: number;
    hasTransparency: boolean;
    modTime: Date;
    creTime: Date;
    size: number;
}

/**
 * Gets detailed metadata for GIF files
 * @param filePath Path to the GIF file
 * @returns Promise resolving to GifMeta
 */
export default async function getGifMetadata(filePath: string): Promise<RawGifMeta> {
    const stats = await fs.stat(filePath);
    const buffer = await fs.readFile(filePath);

    try {
        const reader = new GifReader(buffer);
        const frameDelays: number[] = [];
        let totalDuration = 0;
        let hasTransparency = false;

        for (let i = 0; i < reader.numFrames(); i++) {
            const frameInfo = reader.frameInfo(i);
            frameDelays.push(frameInfo.delay * 10);
            totalDuration += frameInfo.delay * 0.01;

            if (frameInfo.transparent_index !== undefined) hasTransparency = true;
        }

        let loopCount = reader.loopCount();

        return {
            width: reader.width,
            height: reader.height,
            frames: reader.numFrames(),
            duration: totalDuration,
            frameDelays,
            loopCount: loopCount || Infinity,
            colorDepth: Math.log2(reader.frameInfo(0).palette_size || 256),
            hasTransparency,
            modTime: stats.mtime,
            creTime: stats.birthtime || stats.ctime,
            size: stats.size,
        };
    } catch (err) {
        throw new Error(`Failed to parse GIF: ${err instanceof Error ? err.message : String(err)}`);
    }
}
