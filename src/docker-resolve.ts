import path from "path";
import url from "url";
import os from "node:os";

const __filename = url.fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let dataFolder;
let logFilePath;
let uploadTempFolder;
let apiURL;

// volumes:
//  - ./logs:/logs
//  - ./.upload:/.upload
//  - ./data:/static

if (os.platform() === "linux") {
    //# Docker internal
    dataFolder = path.resolve("/static/contents");
    logFilePath = path.resolve("/logs/ms-media-access.log");
    uploadTempFolder = path.resolve(".uploads");
    apiURL = "http://springboot:8080/api/backend-respone/done";
}
else {
    dataFolder = path.resolve("./data");
    logFilePath = path.resolve("./ms-media-access.log");
    uploadTempFolder = path.resolve(path.join(__dirname, ".uploads"));
    apiURL = "http://localhost:8080/api/backend-respone/done";
}

const CrossPlatformVariable = {
    dataFolder,
    logFilePath,
    uploadTempFolder,
    apiURL,
};

export default CrossPlatformVariable;