import type { Platform } from '../types/uripTani';

/** Every platform the dashboard knows, in display order. */
export const PLATFORMS: Platform[] = ['tiktok', 'instagram', 'threads', 'youtube'];

export function isPlatform(value: unknown): value is Platform {
  return typeof value === 'string' && (PLATFORMS as string[]).includes(value);
}
