import Path from "node:path";
import fs from "node:fs";
import Logger from "./utils/logger.js";
import mediaBundler from "./utils/bundler.js";
import mongoInterface from "./utils/mongodb-repo.js";
import caculateHashsum from "./utils/generator/hash.js";
import CrossPlatformVariable from "./docker-resolve.js";

const dataFolder = CrossPlatformVariable.dataFolder;

export default async function bundleHandler(file: string, fileName: string, userId: string) {
    Logger.info("From user: @, File name: @", userId, fileName);

    try {
        const [fileHashsum, { ImageModel, VideoModel, GifModel, AudioModel, AnyModel, HashsumModel }] = await Promise.all([caculateHashsum(file, "sha256"), mongoInterface()]);

        const exist = await HashsumModel.findOne({ id: fileHashsum });

        if (exist) {
            let existingData = null;

            switch (exist.type) {
                case "video":
                    existingData = await VideoModel.findOne({ hash: fileHashsum });
                    break;
                case "audio":
                    existingData = await AudioModel.findOne({ hash: fileHashsum });
                    break;
                case "gif":
                    existingData = await GifModel.findOne({ hash: fileHashsum });
                    break;
                case "image":
                    existingData = await ImageModel.findOne({ hash: fileHashsum });
                    break;
                case "other":
                    existingData = await AnyModel.findOne({ hash: fileHashsum });
                    break;
            }

            if (existingData) {
                Logger.debug("Duplicate hash found. Returning existing data.");
                return { error: false, data: existingData, type: exist.type };
            }
            Logger.warn("Hashsum exists but original data not found. Proceeding with reimport.");
        }

        const { name, path, thumbnailPath, meta, type } = await mediaBundler(file, dataFolder);

        Logger.debug("File save at: @", path);

        switch (type) {
            case "video": {
                const cacheName0 = Path.basename(thumbnailPath);
                const data0 = {
                    meta,
                    userID: userId,
                    file: name,
                    thumbnailFile: cacheName0,
                    originalFileName: fileName,
                    hash: fileHashsum,
                };

                await Promise.all([new VideoModel(data0).save(), new HashsumModel({ hashsum: fileHashsum, type }).save()]);
                return { error: false, type: 'video', data: data0 };
            }
            case "gif": {
                const cacheName1 = Path.basename(thumbnailPath);
                const data1 = {
                    meta,
                    userID: userId,
                    file: name,
                    thumbnailFile: cacheName1,
                    originalFileName: fileName,
                    hash: fileHashsum,
                };

                await Promise.all([new GifModel(data1).save(), new HashsumModel({ hashsum: fileHashsum, type }).save()]);
                return { error: false, type: 'gif', data: data1 };
            }
            case "image": {
                const data2 = {
                    meta,
                    userID: userId,
                    file: name,
                    originalFileName: fileName,
                    hash: fileHashsum,
                };

                await Promise.all([new ImageModel(data2).save(), new HashsumModel({ hashsum: fileHashsum, type }).save()]);
                return { error: false, type: 'image', data: data2 };
            }
            case "audio": {
                const cacheName2 = Path.basename(thumbnailPath);
                const data3 = {
                    meta,
                    userID: userId,
                    thumbnailFile: cacheName2,
                    file: name,
                    originalFileName: fileName,
                    hash: fileHashsum,
                };

                await Promise.all([new AudioModel(data3).save(), new HashsumModel({ hashsum: fileHashsum, type }).save()]);
                return { error: false, type: 'audio', data: data3 };
            }
            case "other": {
                const data4 = {
                    meta,
                    userID: userId,
                    file: name,
                    originalFileName: fileName,
                    hash: fileHashsum,
                };

                await Promise.all([new AnyModel(data4).save(), new HashsumModel({ hashsum: fileHashsum, type }).save()]);
                return { error: false, type: 'other', data: data4 };
            }
            default:
                throw new Error("Invalid type, impossible case!");
        }
    } catch (e) {
        console.error(e);
        return { error: true, message: (e as Error).message };
    } finally {
        Logger.debug("Delete temp file: @", file);
        if (fs.existsSync(file)) fs.rmSync(file);
    }
}
