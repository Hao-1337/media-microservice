import fs from "fs/promises";
import * as mm from "music-metadata";
import { fileTypeFromBuffer } from "file-type";

export interface RawAudioMeta {
    type: string; // 'MP3', 'WAV', 'FLAC', etc.
    codec: string; // Audio codec
    bitrate?: number; // in kbps
    sampleRate?: number; // in Hz
    bitsPerSample?: number; // 16, 24, etc.
    duration: number; // in seconds
    channels?: number; // 1 (mono), 2 (stereo), etc.
    size: number; // in bytes
    modTime: Date;
    creTime: Date;

    supermeta: {
        title?: string;
        artist?: string;
        album?: string;
        year?: number;
        track?: { no: number | null; of: number | null };
        genre?: string[];
        picture?: {
            format: string;
            data: Uint8Array;
            description?: string;
            type?: string;
            name?: string;
        };
    };
}

export default async function getAudioMetadata(filePath: string): Promise<RawAudioMeta> {
    const [stats, buffer] = await Promise.all([fs.stat(filePath), fs.readFile(filePath)]);

    const fileType = await fileTypeFromBuffer(buffer);
    const fileExtension = filePath.split(".").pop()?.toUpperCase() || "UNKNOWN";

    try {
        const metadata = await mm.parseBuffer(buffer, fileType?.mime || "application/octet-stream");

        return {
            type: fileType?.ext?.toUpperCase() || fileExtension,
            codec: metadata.format.codec || "UNKNOWN",
            bitrate: metadata.format.bitrate,
            sampleRate: metadata.format.sampleRate,
            bitsPerSample: metadata.format.bitsPerSample,
            duration: metadata.format.duration || 0,
            channels: metadata.format.numberOfChannels,
            size: stats.size,
            modTime: stats.mtime,
            creTime: stats.birthtime || stats.ctime,

            supermeta: {
                title: metadata.common.title,
                artist: metadata.common.artist,
                album: metadata.common.album,
                year: metadata.common.year,
                track: metadata.common.track,
                genre: metadata.common.genre,
                picture: metadata.common.picture?.[0],
            },
        };
    } catch (err) {
        throw new Error(`Failed to parse audio metadata: ${err instanceof Error ? err.message : String(err)}`);
    }
}
