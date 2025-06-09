import mediaBundler from "./utils/bundler";
import path from "path";

import { fileURLToPath } from "url";
import { dirname } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const file = path.resolve(__dirname, "../data/videos/địt nhau trên cây cau.mp4");

mediaBundler(file, "video/mp4");
