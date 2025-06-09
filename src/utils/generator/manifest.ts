import fs from "fs";
import path from "path";
import ffmpeg from "fluent-ffmpeg";

import { fileURLToPath } from "url";
import { dirname } from "path";
import crypto from "crypto";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

let json: VideoMeta[] = [];
const mDir = path.resolve(__dirname, "manifest.json");

if (fs.existsSync(mDir)) json = JSON.parse(fs.readFileSync(mDir, { encoding: "utf-8" }));

for (let file of fs.readdirSync(path.resolve(__dirname, "videos"))) {
    file = path.resolve(__dirname, "videos", file);
    const thumbPath =
        crypto
            .createHash("sha256")
            .update(file + Date.now())
            .digest("hex") + ".jpg";
    const index = json.findIndex((v) => v.fileName === file);

    if (index === -1)
        json.push({
            title: path.basename(file),
            subTitle: "Not provided",
            description: "",
            videoId: "",
            thumbnailUrl: thumbPath,
            duration: await new Promise((res, rej) => {
                ffmpeg.ffprobe(file, (err, metadata) => {
                    if (err) return rej(err);

                    const duration = +`${metadata.format.duration}`;
                    const vStream = metadata.streams.find((s) => s.codec_type === "video");
                    const fpsStr = vStream?.r_frame_rate;
                    if (!fpsStr) throw new Error("Not a video");
                    const [num, denum] = fpsStr.split("/").map(Number);
                    const fps = denum === 0 ? 0 : num / denum;

                    const frameTime = 11 / fps;
                    const targetFrame = frameTime > duration ? 0 : frameTime;

                    ffmpeg(file)
                        .seekInput(targetFrame)
                        .frames(1)
                        .output(path.resolve(__dirname, "video-thumbnails", thumbPath))
                        .on("end", () => res(duration))
                        .on("error", rej)
                        .run();
                });
            }),
            fileName: path.basename(file),
            uploadTime: fs.statSync(file).ctime.getTime(),
            userId: "null",
        });
}

fs.writeFileSync("manifest.json", JSON.stringify(json, null, 4));
