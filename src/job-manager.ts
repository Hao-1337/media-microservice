import CrossPlatformVariable from "./docker-resolve.js";
import Logger from "./utils/logger.js";

export interface JobInfo<T = unknown> {
    status: "queue" | "pending" | "complete" | "error";
    filePath: string;
    thread?: Promise<void>;
    result?: T;
}

export default class JobManager<T extends Record<string, unknown>> {
    private activeCount = 0;
    private processQueue: (() => void)[] = [];
    private jobs = new Map<string, JobInfo<T>>();

    constructor(private handler: (filePath: string, fileName: string, userId: string) => Promise<T>, private maxConcurrent = 5) {}

    public enqueue(jobId: string, userId: string, filePath: string, fileName: string): void {
        this.jobs.set(jobId, {
            filePath,
            status: "queue",
        });

        const wrapper = () => {
            this.jobs.get(jobId)!.thread = this.task(jobId, userId, filePath, fileName);
        };

        if (this.activeCount < this.maxConcurrent) wrapper();
        else {
            this.processQueue.push(wrapper);
            Logger.info(`Job ${jobId} queued`.cyan);
        }
    }

    private async task(jobId: string, userId: string, filePath: string, fileName: string): Promise<void> {
        const startTime = Date.now();
        let result: T = {} as T;

        try {
            this.activeCount++;
            const job = this.jobs.get(jobId)!;
            job.status = "pending";
            Logger.info(`Processing file: ${filePath} (Job: ${jobId})`.yellow);

            result = await this.handler(filePath, fileName, userId);
            job.status = "complete";
            job.result = result;

            Logger.info(`File processed successfully (Job: ${jobId})`.green);
        } catch (error) {
            const job = this.jobs.get(jobId);
            if (job) job.status = "error";
            result = { error: true } as unknown as T;
            Logger.error(`Error processing file (Job: ${jobId}): ${error}`);
        } finally {
            this.activeCount--;
            this.processNext();

            setTimeout(() => {
                this.jobs.delete(jobId);
                Logger.info(`Cleaned up job ${jobId} from memory`.dim);
            }, 5000);

            try {
                fetch(`${CrossPlatformVariable.apiURL}?userId=${userId}&jobId=${jobId}&process-time=${Date.now() - startTime}`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(result),
                })
                    .then((r) => {
                        try { return r.json(); } catch { return { error: true, message: r }; }
                    })
                    .catch()
                    .then((r) => Logger.info("Server resopne: @", JSON.stringify(r)));
            } catch (e) {
                console.error("Failed to communicate with springboot: ", e);
            }
        }
    }

    private processNext() {
        if (this.activeCount >= this.maxConcurrent) return;
        const nextTask = this.processQueue.shift();
        if (nextTask) nextTask();
    }

    public getJobInfo(jobId: string): JobInfo<T> | undefined {
        return this.jobs.get(jobId);
    }

    public getResult(jobId: string): T | undefined {
        return this.jobs.get(jobId)?.result;
    }

    public get allJobs(): Map<string, JobInfo<T>> {
        return this.jobs;
    }
}
