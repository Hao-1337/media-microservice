import path from "path";
import fs from "fs";
import url from "url";
import ffmpeg from "fluent-ffmpeg";
import { RawVideoMeta } from "../meta/video.js";
import { RawGifMeta } from "../meta/gif.js";

const __filename = url.fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default async function thumbnailGenerator(file: string, meta: RawVideoMeta | RawGifMeta, thumbnail: string): Promise<void> {
    file = path.resolve(file);
    thumbnail = path.resolve(thumbnail);

    if (!fs.existsSync(file)) throw new Error("File not found!");

    return new Promise((res, rej) => {
        ffmpeg.ffprobe(file, (err) => {
            if (err) return rej(err);

            const frameTime = Math.ceil((meta as RawVideoMeta).fps || 0);
            const targetTime = frameTime > +meta.duration ? 0 : frameTime;

            ffmpeg(file)
                .seekInput(targetTime)
                .frames(1)
                .output(path.resolve(__dirname, "video-thumbnails", thumbnail))
                .on("end", () => res())
                .on("error", rej)
                .run();
        });
    });
}
