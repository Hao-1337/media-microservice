import fs from "fs";
import path from "path";
import colors from "colors/safe.js";

export enum LogLevel {
    INFO,
    DEBUG,
    WARN,
    ERROR,
}

export default class Logger {
    static writeLogFile = true;
    private static level: LogLevel = LogLevel.INFO;
    private static logFilePath = `log_${Date.now()}.log`;
    private static timers: Record<string, number> = {};

    static setLogLevel(level: LogLevel) {
        Logger.level = level;
    }

    static setLogFilePath(file: string) {
        let directory = path.dirname(file);
        const ext = path.extname(file);
        let name = path.basename(file, ext);

        if (!fs.existsSync(directory)) {
            console.warn(colors.yellow(`Invalid path (doesn't exist). Using current directory for log file!`));
            directory = path.resolve(".");
        }

        if (ext !== ".log") throw new Error("Invalid file extension. ONLY '.log' is allowed!");

        Logger.logFilePath = path.join(directory, `${name}${ext}`);
    }

    private static getTimestamp(): string {
        return new Date().toISOString().replace("T", " ").substring(0, 19);
    }

    private static formatMessage(_level: LogLevel, format: string, values: unknown[]): string {
        let idx = 0;
        const message = format.replace(/@/g, () => String(values[idx++] ?? "@"));
        return message;
    }

    private static stripAnsi(text: string): string {
        return text.replace(/\u001B\[[;\d]*m/g, "");
    }

    private static log(level: LogLevel, format: string, ...values: unknown[]) {
        if (level < Logger.level) return;

        const timestamp = Logger.getTimestamp();
        const levelStr = {
            [LogLevel.INFO]: colors.green("INFO"),
            [LogLevel.DEBUG]: colors.blue("DEBUG"),
            [LogLevel.WARN]: colors.yellow("WARN"),
            [LogLevel.ERROR]: colors.red("ERROR"),
        }[level];

        const msg = Logger.formatMessage(level, format, values);
        const coloredMsg = `[${levelStr}][${colors.cyan(timestamp)}] ${colors.gray(msg)}`;
        const plainMsg = `[${LogLevel[level]}][${timestamp}] ${Logger.stripAnsi(msg)}`;

        console.log(coloredMsg);
        if (Logger.writeLogFile) fs.appendFileSync(Logger.logFilePath, plainMsg + "\n", { encoding: "utf-8" });
    }

    static info(format: string, ...values: unknown[]) {
        Logger.log(LogLevel.INFO, format, ...values);
    }

    static debug(format: string, ...values: unknown[]) {
        Logger.log(LogLevel.DEBUG, format, ...values);
    }

    static warn(format: string, ...values: unknown[]) {
        Logger.log(LogLevel.WARN, format, ...values);
    }

    static error(format: string, ...values: unknown[]) {
        Logger.log(LogLevel.ERROR, format, ...values);
    }

    static exception(error: Error): string {
        const timestamp = Logger.getTimestamp();
        const stackTrace = error.stack || error.message;
        const formatted = `[${colors.red("ERROR")}][${colors.cyan(timestamp)}]\n${colors.red(stackTrace)}`;
        console.error(formatted);

        if (Logger.writeLogFile) {
            fs.appendFileSync(Logger.logFilePath, `[ERROR][${timestamp}]\n${Logger.stripAnsi(stackTrace)}\n`, "utf-8");
        }

        return stackTrace;
    }

    static time(id: string, message: string) {
        Logger.timers[id] = Date.now();
        Logger.info(message);
    }

    static timeEnd(id: string, message: string) {
        const start = Logger.timers[id];
        if (start) {
            const elapsed = Date.now() - start;
            Logger.info(`${message} (elapsed time: ${elapsed}ms)`);
            delete Logger.timers[id];
        }
    }
}
