import type { Prisma } from '@/lib/generated/prisma/client'

/** SQLite has no array columns, so lists are stored as JSON. These helpers read them safely. */
export function strings(value: Prisma.JsonValue | null | undefined): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []
}

export function numbers(value: Prisma.JsonValue | null | undefined): number[] {
  return Array.isArray(value) ? value.filter((v): v is number => typeof v === 'number') : []
}

export function records<T>(value: Prisma.JsonValue | null | undefined): T[] {
  return Array.isArray(value) ? (value as unknown as T[]) : []
}
