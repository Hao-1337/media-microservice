import * as mongoose from "mongoose";
import dotenv from "dotenv";
import { RawImageMeta } from "./meta/picture";
import { RawVideoMeta } from "./meta/video";
import { RawGifMeta } from "./meta/gif";

dotenv.config();

export interface DBAudioMeta {
    type: string;
    codec: string;
    bitrate?: number;
    sampleRate?: number;
    bitsPerSample?: number;
    duration: number;
    channels?: number;
    size: number;
    modTime: Date;
    creTime: Date;

    supermeta: {
        title?: string;
        artist?: string;
        album?: string;
        year?: number;
        track?: { no: number | null; of: number | null };
        genre?: string[];
    };

    thumbnailFileName: string;
}

export type DBVideoMeta = RawVideoMeta;
export type DBImageMeta = RawImageMeta;
export type DBGifMeta = RawGifMeta;

const ImageSchema = new mongoose.Schema<DBImageMeta>({
    format: { type: String, required: true },
    width: { type: Number, required: true },
    height: { type: Number, required: true },
    aspectRatio: { type: String, required: true },
    modTime: { type: Date, required: true },
    creTime: { type: Date, required: true },
    author: String,
    exif: { type: Map, of: String },
});

const VideoSchema = new mongoose.Schema<DBVideoMeta>({
    codec: { type: String, required: true },
    duration: { type: String, required: true },
    fps: { type: Number, required: true },
    width: { type: Number, required: true },
    height: { type: Number, required: true },
    aspectRatio: { type: String, required: true },
    modTime: { type: Date, required: true },
    creTime: { type: Date, required: true },
    author: String,
});

const GifSchema = new mongoose.Schema<DBGifMeta>({
    width: { type: Number, required: true },
    height: { type: Number, required: true },
    frames: { type: Number, required: true },
    duration: { type: Number, required: true },
    frameDelays: { type: [Number], required: true },
    loopCount: { type: Number, required: true },
    colorDepth: { type: Number, required: true },
    hasTransparency: { type: Boolean, required: true },
    modTime: { type: Date, required: true },
    creTime: { type: Date, required: true },
    size: { type: Number, required: true },
});

const AudioSchema = new mongoose.Schema<DBAudioMeta>({
    type: { type: String, required: true },
    codec: { type: String, required: true },
    bitrate: Number,
    sampleRate: Number,
    bitsPerSample: Number,
    duration: { type: Number, required: true },
    channels: Number,
    size: { type: Number, required: true },
    modTime: { type: Date, required: true },
    creTime: { type: Date, required: true },
    supermeta: {
        title: String,
        artist: String,
        album: String,
        year: Number,
        track: {
            no: Number,
            of: Number,
        },
        genre: [String],
    },
    thumbnailFileName: { type: String, required: true },
});

let ImageModel: mongoose.Model<DBImageMeta>;
let VideoModel: mongoose.Model<DBVideoMeta>;
let GifModel: mongoose.Model<DBGifMeta>;
let AudioModel: mongoose.Model<DBAudioMeta>;

export default async function mongoInterface() {
    const uri = `mongodb://${process.env.USER}:${process.env.PASSWORD}@${process.env.HOST}:${process.env.PORT}/website`;

    await mongoose.connect(uri, {
        useNewUrlParser: true,
        useUnifiedTopology: true,
        authSource: "admin",
    } as mongoose.ConnectOptions);

    ImageModel = mongoose.models.Image || mongoose.model<DBImageMeta>("Image", ImageSchema);
    VideoModel = mongoose.models.Video || mongoose.model<DBVideoMeta>("Video", VideoSchema);
    GifModel = mongoose.models.Gif || mongoose.model<DBGifMeta>("Gif", GifSchema);
    AudioModel = mongoose.models.Audio || mongoose.model<DBAudioMeta>("Audio", AudioSchema);

    return { ImageModel, VideoModel, GifModel, AudioModel };
}
