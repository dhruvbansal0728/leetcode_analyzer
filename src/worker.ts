import { runJob, type Job } from './analysis'

self.onmessage = ({ data }: MessageEvent<Job>) => {
  self.postMessage(runJob(data))
}
