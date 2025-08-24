import crypto from "crypto";
import path from "path";
import fssync from "fs";
import fspromise from "fs/promises";
import getVideoMetadata, { RawVideoMeta } from "./meta/video.js";
import thumbnailGenerator from "./generator/thumbnail.js";
import getGifMetadata, { RawGifMeta } from "./meta/gif.js";
import getImageMetadata, { RawImageMeta } from "./meta/picture.js";
import PNGConverter from "./converter/png.js";
import isIllegalFileType from "./ban-filetype.js";
import getAudioMetadata, { RawAudioMeta } from "./meta/audio.js";
import * as FileType from "file-type";
import * as MimeType from "mime-types";
import mp4Converter from "./converter/mp4.js";
import mp3Converter from "./converter/mp3.js";
import audioThumbnailGenerator from "./generator/audio-thumbnail.js";
import Logger from "./logger.js";

export class IllegalFile extends Error {}
interface IVideoBundleResult {
    name: string;
    path: string;
    thumbnailPath: string;
    meta: RawVideoMeta;
    type: "video";
}

interface IGifBundleResult {
    name: string;
    path: string;
    thumbnailPath: string;
    meta: RawGifMeta;
    type: "gif";
}

interface IImageBundleResult {
    name: string;
    path: string;
    meta: RawImageMeta;
    thumbnailPath: undefined;
    type: "image";
}

interface IAudioBundleResult {
    name: string;
    path: string;
    thumbnailPath: string;
    meta: RawAudioMeta;
    type: "audio";
}

interface IAnyBundleResult {
    name: string;
    path: string;
    meta: {
        modTime: Date;
        creTime: Date;
    };
    thumbnailPath: undefined;
    type: "other";
}

export type BundleResult = IVideoBundleResult | IImageBundleResult | IGifBundleResult | IAudioBundleResult | IAnyBundleResult;

export default async function mediaBundler(filePath: string, outputDir: string, mimeType?: string): Promise<BundleResult> {
    mimeType = mimeType || ((await FileType.fileTypeFromFile(filePath)) as FileType.FileTypeResult)?.mime || MimeType.lookup(filePath) || 'application/octet-stream';
    Logger.debug("Minetype: @", mimeType);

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
        let filename = `${hashName}${path.extname(filePath)}`;

        let videoPath = path.join(videoFolder, filename);
        const thumbnailPath = path.join(thumbnailFolder, `${hashName}.png`);

        await thumbnailGenerator(filePath, meta, thumbnailPath);

        //$ Auto convert small video to .mp4
        if (mimeType !== "video/mp4" && meta.size <= 32 * 1024 * 1024 /** 32MB */) {
            filename = `${hashName}.mp4`;
            videoPath = path.resolve(videoFolder, filename);
            await mp4Converter(filePath, videoPath);

            await fspromise.utimes(videoPath, meta.creTime, meta.modTime);
        }
        else {
            await fspromise.copyFile(filePath, videoPath);
            await fspromise.unlink(filePath);
        }

        return {
            name: filename,
            path: videoPath,
            thumbnailPath: thumbnailPath,
            meta,
            type: "video",
        };
    }

    if (mimeType === "image/gif") {
        const meta = await getGifMetadata(filePath);
        const gifPath = path.join(gifFolder, `${hashName}.gif`);
        const thumbnailPath = path.join(thumbnailFolder, `${hashName}.png`);

        await thumbnailGenerator(filePath, meta, thumbnailPath);
        await fspromise.copyFile(filePath, gifPath);
        await fspromise.unlink(filePath);

        return {
            name: `${hashName}.gif`,
            path: thumbnailPath,
            thumbnailPath: thumbnailPath,
            meta,
            type: "gif",
        };
    }

    if (mimeType.startsWith("image/")) {
        const meta = await getImageMetadata(filePath);

        let filename = `${hashName}${path.extname(filePath)}`;
        let imagePath = path.join(pictureFolder, filename);

        if (mimeType !== "image/jpeg" && meta.size <= 8 * 1024 * 1024 /** 8MB */) {
            filename = `${hashName}.png`;
            imagePath = path.join(pictureFolder, filename);
            await PNGConverter(filePath, imagePath);

            await fspromise.utimes(imagePath, meta.creTime, meta.modTime);
        }
        else {
            await fspromise.copyFile(filePath, imagePath);
            await fspromise.unlink(filePath);
        }

        return {
            name: filename,
            path: imagePath,
            meta,
            thumbnailPath: undefined,
            type: "image",
        };
    }

    if (mimeType.startsWith("audio/")) {
        const meta = await getAudioMetadata(filePath);
        let filename = `${hashName}${path.extname(filePath)}`;

        let audioPath = path.join(audioFolder, filename);

        //$ Auto convert small audio to .mp3
        if (mimeType !== "video/mp3" && meta.size <= 8 * 1024 * 1024 /** 8MB */) {
            filename = `${hashName}.mp3`;
            audioPath = path.join(audioFolder, filename);
            await mp3Converter(filePath, audioPath);

            await fspromise.utimes(audioPath, meta.creTime, meta.modTime);
        }
        else {
            await fspromise.copyFile(filePath, audioPath);
            await fspromise.unlink(filePath);
        }

        const thumbnailPath = await audioThumbnailGenerator(meta, thumbnailFolder, hashName);

        return {
            name: filename,
            path: audioPath,
            thumbnailPath: thumbnailPath,
            meta,
            type: "audio",
        };
    }

    if (isIllegalFileType(filePath)) throw new IllegalFile(filePath);

    const stats = fssync.statSync(filePath);
    const finalPath = path.join(otherFolder, `${hashName}${path.extname(filePath)}`);

    await fspromise.copyFile(filePath, finalPath);
    await fspromise.unlink(filePath);

    return {
        name: `${hashName}.${path.extname(filePath)}`,
        path: finalPath,
        meta: {
            modTime: stats.mtime,
            creTime: stats.birthtime || stats.ctime,
        },
        thumbnailPath: undefined,
        type: "other",
    };
}
