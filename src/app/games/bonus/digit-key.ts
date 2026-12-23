// The digit a key types, on the top row or the numeric keypad; null for any other key.
export function digitFrom(code: string): number | null {
  const digit = /^(?:Digit|Numpad)(\d)$/.exec(code);
  return digit && Number(digit[1]);
}
