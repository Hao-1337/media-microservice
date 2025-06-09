import sharp from "sharp";

export default async function JPEGConverter(fileI: string, fileO: string) {
    return await sharp(fileI).jpeg().toFile(fileO);
}
