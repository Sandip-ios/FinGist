/** Reads saved JSON safely: corrupted or unexpected data gives the fallback instead of an error. */
export function parseList<T>(raw: string | null | undefined): T[] {
  try {
    const v = raw ? JSON.parse(raw) : null;
    return Array.isArray(v) ? (v as T[]) : [];
  } catch {
    return [];
  }
}

export function parseObject<T extends object>(raw: string | null | undefined): Partial<T> {
  try {
    const v = raw ? JSON.parse(raw) : null;
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Partial<T>) : {};
  } catch {
    return {};
  }
}
