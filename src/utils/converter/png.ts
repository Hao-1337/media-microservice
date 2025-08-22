import sharp from "sharp";

export default async function PNGConverter(fileI: string, fileO: string) {
    return await sharp(fileI).png().toFile(fileO);
}
