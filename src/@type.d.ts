interface VideoMeta {
    userId: string;
    videoId: string;

    title: string;
    subTitle: string;
    description: string;

    duration: number;
    thumbnailUrl: string;

    fileName: string;
    uploadTime: number;
}

interface PictureMeta {
    userId: string;
    pictureId: string;

    title: string;
    subTitle: string;
    description: string;

    fileName: string;
    uploadTime: number;
}
