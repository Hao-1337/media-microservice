import { RawAudioMeta } from "../meta/audio.js";
import path from "path";
import fs from "fs";
import sharp from "sharp";
import url from "url";

const __filename = url.fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default async function audioThumbnailGenerator(meta: RawAudioMeta, outputDir: string, hash: string): Promise<string> {
    if (!meta.thumbnail) {
        const existPath = path.resolve(outputDir, "file-noise-icon-text-logo-thumbnail.jpeg");

        if (!fs.existsSync(existPath)) fs.copyFileSync(path.resolve(__dirname, "./file-noise-icon-text-logo-thumbnail.jpeg"), existPath);

        return existPath;
    }

    const outputPath = path.resolve(outputDir, `${hash}.mp4`);
    await sharp(meta.thumbnail.data).jpeg().toFile(outputPath);

    return outputPath;
}
