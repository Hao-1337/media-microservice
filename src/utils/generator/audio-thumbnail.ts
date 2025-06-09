import { RawAudioMeta } from "../meta/audio";
import path from "path";
import fs from "fs";
import sharp from "sharp";
import url from "url";

const __filename = url.fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default async function audioThumbnailGenerator(meta: RawAudioMeta, outputDir: string, hash: string): Promise<string> {
    if (!meta.supermeta || !meta.supermeta.picture) {
        const base = path.dirname(outputDir);
        const existPath = path.resolve(base, "file-noise-icon-text-logo-thumbnail.jpeg");

        if (!fs.existsSync(existPath)) fs.copyFileSync(path.resolve(__dirname, "./file-noise-icon-text-logo-thumbnail.jpeg"), existPath);

        return existPath;
    }

    const outputPath = path.resolve(outputDir, `${hash}.mp4`);
    await sharp(meta.supermeta.picture.data).jpeg().toFile(outputPath);

    return outputPath;
}
