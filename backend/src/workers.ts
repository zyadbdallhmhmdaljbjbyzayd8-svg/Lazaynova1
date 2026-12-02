// Queue skeleton - no HTTP waits for long jobs
export type JobStatus = "queued" | "running" | "done" | "failed" | "cancelled";
export interface Job { id: string; userId: string; type: string; status: JobStatus; progress: number; attempts: number; maxAttempts: number; createdAt: string; }
const jobs = new Map<string, Job>();
export function enqueueJob(userId: string, type: string): Job {
  const id = `job_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const job: Job = { id, userId, type, status: "queued", progress: 0, attempts: 0, maxAttempts: 3, createdAt: new Date().toISOString() };
  jobs.set(id, job);
  return job;
}
export function getJob(userId: string, id: string): Job | null {
  const j = jobs.get(id);
  if (!j || j.userId !== userId) return null; // isolation
  return j;
}
export function listJobs(userId: string): Job[] { return [...jobs.values()].filter(j => j.userId === userId); }
