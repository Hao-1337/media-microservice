import fs from "fs";
import ffmpeg from "fluent-ffmpeg";
import { RawVideoMeta } from "../meta/video.js";
import { RawGifMeta } from "../meta/gif.js";

export default async function thumbnailGenerator(file: string, meta: RawVideoMeta | RawGifMeta, outputPath: string): Promise<void> {
    if (!fs.existsSync(file)) throw new Error("File not found!");

    return new Promise((res, rej) => {
        ffmpeg.ffprobe(file, (err) => {
            if (err) return rej(err);

            const frameTime = Math.ceil((meta as RawVideoMeta).fps || 0);
            const targetTime = frameTime > +meta.duration ? 0 : frameTime;

            ffmpeg(file)
                .seekInput(targetTime)
                .frames(1)
                .output(outputPath)
                .on("end", () => res())
                .on("error", rej)
                .run();
        });
    });
}
