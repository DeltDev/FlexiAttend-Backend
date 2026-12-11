import { BadRequestException, Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';

export interface StoredFile {
  key: string;
  size: number;
}

/**
 * Photo bytes on local disk. Only the caller-built key is
 * stored in Oracle; the file name comes from a UUID, so a client cannot choose
 * a path and path traversal is impossible by construction.
 */
@Injectable()
export class StorageService {
  private readonly root = resolve(process.env.UPLOAD_DIR ?? './uploads');

  async save(
    employeeId: string,
    date: string,
    file: { buffer: Buffer; mimetype: string },
  ): Promise<StoredFile> {
    const ext = file.mimetype === 'image/png' ? 'png' : 'jpg';
    // Forward slashes: the key also appears in JSON, never a Windows path.
    const key = `${employeeId}/${date}/${randomUUID()}.${ext}`;
    const full = join(this.root, key);
    await mkdir(dirname(full), { recursive: true });
    await writeFile(full, file.buffer);
    return { key, size: file.buffer.length };
  }

  /** Absolute path for a stored key; refuses anything that escapes the root. */
  resolveKey(key: string): string {
    // A key written on Windows (the seed used path.join) can hold backslashes.
    // The service reads on Linux, where a backslash is a file name character.
    const normalized = key.replace(/\\/g, '/');
    const full = resolve(this.root, normalized);
    if (full !== this.root && !full.startsWith(`${this.root}${sep}`)) {
      throw new BadRequestException(['Permintaan tidak valid']);
    }
    return full;
  }

  async remove(key: string): Promise<void> {
    await rm(this.resolveKey(key), { force: true });
  }
}
