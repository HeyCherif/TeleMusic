import type {ImportJob} from './types';

export function isActiveImport(job: Pick<ImportJob, 'status' | 'isDemo'>) {
  return !job.isDemo && (job.status === 'queued' || job.status === 'importing' || job.status === 'paused');
}
