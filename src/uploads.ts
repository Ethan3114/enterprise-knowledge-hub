import { ApiError, api } from './api';

/** 对话里上传的一个临时文件（24 小时后自动删除，只有上传的人能用） */
export interface UploadedFile {
  id: string;
  name: string;
  size: number;
  chars: number;
  expiresAt: string;
}

/** 上传文件到对话：返回编号，发消息时带上它，AI 就能读到文件里的文字。 */
export async function uploadChatFile(file: File): Promise<UploadedFile> {
  const form = new FormData();
  form.append('file', file);
  try {
    return await api<UploadedFile>('/uploads', { method: 'POST', body: form });
  } catch (error) {
    throw error instanceof ApiError ? error : new Error('上传失败');
  }
}
