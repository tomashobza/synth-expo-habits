const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';

/** Time-prefixed random id; sortable by creation and unique enough for a single-device store. */
export function createId(now: number = Date.now(), random: () => number = Math.random): string {
  let suffix = '';
  for (let i = 0; i < 10; i++) suffix += ALPHABET[Math.floor(random() * ALPHABET.length)];
  return `${now.toString(36).padStart(9, '0')}${suffix}`;
}
