import { z } from 'zod';

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'Username must be at least 3 characters')
  .max(24, 'Username must be at most 24 characters')
  .regex(/^[a-z0-9_]+$/, 'Username may only contain lowercase letters, numbers, and underscores');

export const userProfileSchema = z.object({
  uid: z.string().min(1),
  username: usernameSchema,
  displayName: z.string().trim().min(1).max(60),
  photoUrl: z.string().url().optional().or(z.literal('')),
  about: z.string().max(160).default(''),
  createdAt: z.unknown().optional(),
});

export type UserProfile = z.infer<typeof userProfileSchema>;

export const chatTypeSchema = z.enum(['dm', 'group']);
export type ChatType = z.infer<typeof chatTypeSchema>;

export const messageTypeSchema = z.enum(['text', 'image', 'video', 'file', 'system']);
export type MessageType = z.infer<typeof messageTypeSchema>;

export const chatSchema = z.object({
  id: z.string().min(1),
  type: chatTypeSchema,
  memberIds: z.array(z.string().min(1)).min(1),
  title: z.string().max(80).optional(),
  lastMessagePreview: z.string().max(140).default(''),
  lastMessageAt: z.unknown().optional(),
  createdBy: z.string().min(1),
});

export type ChatSummary = z.infer<typeof chatSchema>;

export const messageSchema = z.object({
  id: z.string().min(1),
  senderId: z.string().min(1),
  type: messageTypeSchema.default('text'),
  text: z.string().max(4000).default(''),
  storagePath: z.string().optional(),
  sentAt: z.unknown().optional(),
  deliveredTo: z.array(z.string()).default([]),
  readBy: z.array(z.string()).default([]),
  deletedForAll: z.boolean().default(false),
});

export type Message = z.infer<typeof messageSchema>;

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/^@+/, '');
}

export function formatMessagePreview(text: string, type: MessageType = 'text'): string {
  if (type === 'image') return 'Photo';
  if (type === 'video') return 'Video';
  if (type === 'file') return 'File';
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length > 100 ? `${clean.slice(0, 97)}...` : clean;
}
