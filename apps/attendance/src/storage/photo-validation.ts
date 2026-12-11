import { BadRequestException } from '@nestjs/common';
import { sep } from 'node:path';

export const MAX_UPLOAD_BYTES = Number(process.env.MAX_UPLOAD_BYTES ?? 5_242_880);


export interface UploadFile {
  mimetype: string;
  size: number;
  buffer: Buffer;
}

const JPEG = Buffer.from([0xff, 0xd8, 0xff]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47]);


export function assertImage(file?: UploadFile): void {
  if (!file) throw new BadRequestException(['Foto bukti wajib diunggah']);
  if (file.mimetype !== 'image/jpeg' && file.mimetype !== 'image/png') {
    throw new BadRequestException(['Format foto harus JPEG atau PNG']);
  }
  const head = file.buffer.subarray(0, 4);
  const matches =
    file.mimetype === 'image/jpeg' ? head.subarray(0, 3).equals(JPEG) : head.equals(PNG);
  if (!matches) {
    throw new BadRequestException(['Isi file tidak sesuai dengan format gambar']);
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new BadRequestException(['Ukuran foto maksimal 5 MB']);
  }
}

export const PATH_SEPARATOR = sep;
