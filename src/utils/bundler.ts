import crypto from "crypto";
import path from "path";
import fssync from "fs";
import getVideoMetadata from "./meta/video";
import thumbnailGenerator from "./generator/thumbnail";
import getGifMetadata from "./meta/gif";
import getImageMetadata from "./meta/picture";
import JPEGConverter from "./converter/jpeg";
import isIllegalFileType from "./ban-filetype";
import getAudioMetadata from "./meta/audio";
import * as FileType from "file-type";
import mp4Converter from "./converter/mp4";
import mp3Converter from "./converter/mp3";
import audioThumbnailGenerator from "./generator/audio-thumbnail";

export class IllegalFile extends Error {}

export default async function mediaBundler(filePath: string, outputDir: string, mimeType?: string) {
    filePath = path.resolve(filePath);
    outputDir = path.resolve(outputDir);
    mimeType = mimeType || ((await FileType.fileTypeFromFile(filePath)) as FileType.FileTypeResult).mime;

    const thumbnailFolder = path.resolve(outputDir, "thumbnails");
    const gifFolder = path.resolve(outputDir, "gifs");
    const videoFolder = path.resolve(outputDir, "videos");
    const pictureFolder = path.resolve(outputDir, "pictures");
    const otherFolder = path.resolve(outputDir, "others");
    const audioFolder = path.resolve(outputDir, "audios");

    if (!fssync.existsSync(thumbnailFolder)) fssync.mkdirSync(thumbnailFolder, { recursive: true });
    if (!fssync.existsSync(videoFolder)) fssync.mkdirSync(videoFolder, { recursive: true });
    if (!fssync.existsSync(gifFolder)) fssync.mkdirSync(gifFolder, { recursive: true });
    if (!fssync.existsSync(pictureFolder)) fssync.mkdirSync(pictureFolder, { recursive: true });
    if (!fssync.existsSync(otherFolder)) fssync.mkdirSync(otherFolder, { recursive: true });
    if (!fssync.existsSync(audioFolder)) fssync.mkdirSync(audioFolder, { recursive: true });

    const ext = path.extname(filePath);
    const baseName = path.basename(filePath, ext);
    const hashName = crypto
        .createHash("sha256")
        .update(baseName + Date.now())
        .digest("hex");

    if (mimeType.startsWith("video/")) {
        const meta = await getVideoMetadata(filePath);
        let filename = `${hashName}.${path.extname(filePath)}`;

        const videoPath = path.join(videoFolder, filename);
        const thumbnailPath = path.join(thumbnailFolder, `${hashName}.jpeg`);

        //$ Auto convert small video to .mp4
        if (mimeType !== "video/mp4" && meta.size <= 32 * 1024 * 1024 /** 32MB */) {
            filename = `${hashName}.mp4`;
            await mp4Converter(filePath, videoPath);
        }
        await thumbnailGenerator(videoPath, meta, thumbnailPath);

        return {
            name: filename,
            path: videoPath,
            thumbnailPath: thumbnailPath,
            meta,
        };
    }

    if (mimeType.startsWith("image/")) {
        const meta = await getImageMetadata(filePath);

        let filename = `${hashName}.${path.extname(filePath)}`;
        let imagePath = path.join(pictureFolder, filename);

        if (mimeType !== "image/jpeg" && meta.size <= 8 * 1024 * 1024 /** 8MB */) {
            filename = `${hashName}.mp4`;
            imagePath = path.join(pictureFolder, filename);
            await JPEGConverter(filePath, imagePath);
        }

        return {
            name: filename,
            path: imagePath,
            meta,
        };
    }

    if (mimeType === "image/gif") {
        const meta = await getGifMetadata(filePath);
        const gifPath = path.join(gifFolder, `${hashName}.gif`);
        const thumbnailPath = path.join(thumbnailFolder, `${hashName}.jpeg`);

        await thumbnailGenerator(gifPath, meta, thumbnailPath);
        return {
            name: `${hashName}.gif`,
            path: thumbnailPath,
            thumbnailPath: thumbnailPath,
            meta,
        };
    }

    if (mimeType.startsWith("audio/")) {
        const meta = await getAudioMetadata(filePath);
        let filename = `${hashName}.${path.extname(filePath)}`;

        const audioPath = path.join(videoFolder, filename);

        //$ Auto convert small audio to .mp3
        if (mimeType !== "video/mp3" && meta.size <= 8 * 1024 * 1024 /** 8MB */) {
            filename = `${hashName}.mp3`;
            await mp3Converter(filePath, audioPath);
        }

        const thumbnailPath = await audioThumbnailGenerator(meta, thumbnailFolder, hashName);

        return {
            name: filename,
            path: audioPath,
            thumbnailPath: thumbnailPath,
            meta,
        };
    }

    if (isIllegalFileType(filePath)) throw new IllegalFile(filePath);

    const stats = fssync.statSync(filePath);
    const finalPath = path.join(otherFolder, `${hashName}.${path.extname(filePath)}`);

    return {
        name: `${hashName}.${path.extname(filePath)}`,
        path: finalPath,
        meta: {
            modTime: stats.mtime,
            creTime: stats.birthtime || stats.ctime,
        },
    };
}
