export const APPEARANCE_KEY = 'anxiu-hid-transparency-v1'
export const DEFAULT_TRANSPARENCY = 0

export function normalizeTransparency(value: unknown): number {
  if ((typeof value !== 'number' && typeof value !== 'string') || value === '') return DEFAULT_TRANSPARENCY
  const number = Number(value)
  return Number.isFinite(number) ? Math.min(70, Math.max(0, Math.round(number))) : DEFAULT_TRANSPARENCY
}

export function readTransparency(storage: Pick<Storage, 'getItem'>): number {
  try { return normalizeTransparency(storage.getItem(APPEARANCE_KEY)) } catch { return DEFAULT_TRANSPARENCY }
}

export function saveTransparency(storage: Pick<Storage, 'setItem'>, value: number): boolean {
  try { storage.setItem(APPEARANCE_KEY, String(normalizeTransparency(value))); return true } catch { return false }
}
