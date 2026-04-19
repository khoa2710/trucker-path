// FMCSA ELD 3-level data-check values (Event / Line / File).
// Appendix A of 49 CFR 395 specifies XOR of 7-bit ASCII bytes of the record's
// field values, masked with a level-specific magic value, then formatted as
// uppercase hex. Event uses a 1-byte magic `C3`, Line uses `96`, and the
// whole-file checksum uses 2-byte magic `969C`.

const EVENT_MAGIC = 0xc3;
const LINE_MAGIC = 0x96;
const FILE_MAGIC = 0x969c;

function xorAsciiBytes(s: string): number {
  let x = 0;
  for (let i = 0; i < s.length; i++) x ^= s.charCodeAt(i) & 0x7f;
  return x;
}

function xorAsciiBytes16(s: string): number {
  let hi = 0;
  let lo = 0;
  for (let i = 0; i < s.length; i++) {
    const b = s.charCodeAt(i) & 0x7f;
    if (i % 2 === 0) hi ^= b;
    else lo ^= b;
  }
  return ((hi << 8) | lo) & 0xffff;
}

function toHex(byte: number, width: number): string {
  return byte.toString(16).toUpperCase().padStart(width, "0");
}

/** Event Data Check Value — 1-byte XOR of concatenated event fields, ^ 0xC3. */
export function eventDataCheck(fieldsConcatenated: string): string {
  return toHex((xorAsciiBytes(fieldsConcatenated) ^ EVENT_MAGIC) & 0xff, 2);
}

/** Line Data Check Value — 1-byte XOR of the entire CSV line (incl. event check), ^ 0x96. */
export function lineDataCheck(lineText: string): string {
  return toHex((xorAsciiBytes(lineText) ^ LINE_MAGIC) & 0xff, 2);
}

/** File Data Check Value — 2-byte alternating XOR over the file (excl. the footer), ^ 0x969C. */
export function fileDataCheck(fileText: string): string {
  return toHex((xorAsciiBytes16(fileText) ^ FILE_MAGIC) & 0xffff, 4);
}
