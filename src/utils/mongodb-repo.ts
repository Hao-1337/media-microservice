import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { RawImageMeta } from './meta/picture.js';
import { RawVideoMeta } from './meta/video.js';
import { RawGifMeta } from './meta/gif.js';

dotenv.config();

export interface DBAudioMeta {
    userID: string;

    meta: {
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
    };

    supermeta: {
        title?: string;
        artist?: string;
        album?: string;
        year?: number;
        track?: { no: number | null; of: number | null };
        genre?: string[];
    };

    thumbnailFile: string;
    file: string;
    hash: string;
    originalFileName: string;
}

export interface DBVideoMeta {
    userID: string;
    meta: RawVideoMeta;

    thumbnailFile: string;
    file: string;
    hash: string;
    originalFileName: string;
}

export interface DBImageMeta {
    userID: string;
    meta: RawImageMeta;

    thumbnailFile: string;
    file: string;
    hash: string;
    originalFileName: string;
}

export interface DBGifMeta {
    userID: string;
    meta: RawGifMeta;

    thumbnailFile: string;
    file: string;
    hash: string;
    originalFileName: string;
}

export interface DBAny {
    userID: string;
    meta: {
        creTime: Date;
        modTime: Date;
    };

    file: string;
    hash: string;
    originalFileName: string;
}

export interface DBHashsum {
    hashsum: string;
    type: 'video' | 'audio' | 'gif' | 'image' | 'other';
}

const HashsumSchema = new mongoose.Schema<DBHashsum>({
    hashsum: { type: String, required: true, unique: true },
    type: {
        type: String,
        required: true,
        enum: ['video', 'audio', 'gif', 'image', 'other'],
    },
});

const AnySchema = new mongoose.Schema<DBAny>({
    meta: {
        modTime: { type: Date, required: true },
        creTime: { type: Date, required: true },
    },

    userID: { type: String, required: true },
    originalFileName: { type: String, require: true },
    file: { type: String, required: true },
    hash: { type: String, required: true },
});

const ImageSchema = new mongoose.Schema<DBImageMeta>({
    meta: {
        format: { type: String, required: true },
        width: { type: Number, required: true },
        height: { type: Number, required: true },
        aspectRatio: { type: String, required: true },
        modTime: { type: Date, required: true },
        creTime: { type: Date, required: true },
        author: String,
        exif: { type: Map, of: String },
    },

    userID: { type: String, required: true },
    originalFileName: { type: String, require: true },
    file: { type: String, required: true },
    hash: { type: String, required: true },
});

const VideoSchema = new mongoose.Schema<DBVideoMeta>({
    meta: {
        codec: { type: String, required: true },
        duration: { type: String, required: true },
        fps: { type: Number, required: true },
        width: { type: Number, required: true },
        height: { type: Number, required: true },
        aspectRatio: { type: String, required: true },
        modTime: { type: Date, required: true },
        creTime: { type: Date, required: true },
        author: String,
    },

    userID: { type: String, required: true },
    originalFileName: { type: String, require: true },
    file: { type: String, required: true },
    thumbnailFile: { type: String, required: true },
    hash: { type: String, required: true },
});

const GifSchema = new mongoose.Schema<DBGifMeta>({
    meta: {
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
    },

    userID: { type: String, required: true },
    originalFileName: { type: String, require: true },
    file: { type: String, required: true },
    thumbnailFile: { type: String, required: true },
    hash: { type: String, required: true },
});

const AudioSchema = new mongoose.Schema<DBAudioMeta>({
    meta: {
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
    },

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

    userID: { type: String, required: true },
    originalFileName: { type: String, require: true },
    file: { type: String, required: true },
    thumbnailFile: { type: String, required: true },
    hash: { type: String, required: true },
});

let AnyModel: mongoose.Model<DBAny>;
let ImageModel: mongoose.Model<DBImageMeta>;
let VideoModel: mongoose.Model<DBVideoMeta>;
let GifModel: mongoose.Model<DBGifMeta>;
let AudioModel: mongoose.Model<DBAudioMeta>;
let HashsumModel: mongoose.Model<DBHashsum>;

export default async function mongoInterface() {
    const dbHost = process.env.MONGO_HOST ?? process.env.HOST;
    const dbPort = process.env.MONGO_PORT ?? process.env.PORT;
    const dbUser = process.env.MONGO_USER ?? process.env.USER;
    const dbPassword = process.env.MONGO_PASSWORD ?? process.env.PASSWORD;
    const database = process.env.DATABASE_NAME;

    if (!dbHost || !dbPort || !dbUser || !dbPassword || !database) throw new Error('One of these infomation is missing: host, port, user, password, database. Did you inject the env yet?');

    const uri = `mongodb://${encodeURIComponent(dbUser)}:${encodeURIComponent(dbPassword)}@${dbHost}:${dbPort}/${database}`;

    if (mongoose.connection.readyState === 0)
        await mongoose.connect(uri, {
            useNewUrlParser: true,
            useUnifiedTopology: true,
            authSource: 'admin',
        } as mongoose.ConnectOptions);

    AnyModel = mongoose.models.Any || mongoose.model<DBAny>('Any', AnySchema);
    ImageModel = mongoose.models.Image || mongoose.model<DBImageMeta>('Image', ImageSchema);
    VideoModel = mongoose.models.Video || mongoose.model<DBVideoMeta>('Video', VideoSchema);
    GifModel = mongoose.models.Gif || mongoose.model<DBGifMeta>('Gif', GifSchema);
    AudioModel = mongoose.models.Audio || mongoose.model<DBAudioMeta>('Audio', AudioSchema);
    HashsumModel = mongoose.models.Hashsum || mongoose.model<DBHashsum>('Hashsum', HashsumSchema);

    return { ImageModel, VideoModel, GifModel, AudioModel, AnyModel, HashsumModel };
}

export type FileModels = {
    AnyModel: mongoose.Model<DBAny>;
    ImageModel: mongoose.Model<DBImageMeta>;
    VideoModel: mongoose.Model<DBVideoMeta>;
    GifModel: mongoose.Model<DBGifMeta>;
    AudioModel: mongoose.Model<DBAudioMeta>;
    HashsumModel: mongoose.Model<DBHashsum>;
};
