import { execFile } from 'node:child_process';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { getStorage } from 'firebase-admin/storage';
import { config } from './config';
import { HttpError } from './errors';

const bucket = config.isProduction ? process.env.DOCUMENT_BUCKET : undefined;
const directory = path.join(config.appBaseDir, 'data', 'documents');
const testFiles = new Map<string, Buffer>();
const remoteFile = (id: string) => getStorage().bucket(bucket).file(`documents/${id}`);

export const storageMode = config.isProduction ? (bucket ? 'private' : 'disabled') : 'development';

export function scanDocument(bytes: Buffer): Promise<void> {
  if (!config.isProduction) return Promise.resolve();
  if (!bucket) throw new HttpError(503, 'Document storage is not configured.');
  return new Promise((resolve, reject) => {
    const scanner = execFile('clamscan', ['--no-summary', '-'], { timeout: 30000 }, error => {
      if (!error) resolve();
      else if (error.code === 1) reject(new HttpError(422, 'The scanner rejected this file. Choose a different document.'));
      else reject(new HttpError(503, 'File scanning is unavailable. Please try again later.'));
    });
    scanner.stdin!.on('error', () => reject(new HttpError(503, 'File scanning is unavailable.'))).end(bytes);
  });
}

// Only server-generated UUIDs are used as keys. Downloads always go through the API.
export const storage = {
  async put(id: string, bytes: Buffer) {
    if (config.isTest) { testFiles.set(id, bytes); return; }
    if (bucket) {
      await remoteFile(id).save(bytes, { resumable: false, contentType: 'application/octet-stream', preconditionOpts: { ifGenerationMatch: 0 } });
      return;
    }
    if (config.isProduction) throw new Error('Storage unavailable');
    await mkdir(directory, { recursive: true, mode: 0o700 });
    await writeFile(path.join(directory, id), bytes, { flag: 'wx', mode: 0o600 });
  },
  async get(id: string) {
    if (config.isTest) return testFiles.get(id);
    if (bucket) return (await remoteFile(id).download())[0];
    if (config.isProduction) throw new Error('Storage unavailable');
    return readFile(path.join(directory, id));
  },
  async remove(id: string) {
    if (config.isTest) { testFiles.delete(id); return; }
    if (bucket) { await remoteFile(id).delete({ ignoreNotFound: true }); return; }
    if (config.isProduction) throw new Error('Storage unavailable');
    await rm(path.join(directory, id), { force: true });
  },
};
