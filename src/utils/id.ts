export function generateUniqueId(prefix: string): string {
  const randomSuffix = Math.random().toString(36).slice(2, 11);
  return `${prefix}-${Date.now()}-${randomSuffix}`;
}
