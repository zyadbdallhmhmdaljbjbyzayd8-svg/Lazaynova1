/**
 * LAZAYNOVA — Native UTF-8 Byte Tokenizer (TypeScript)
 *
 * Byte-for-byte parity with the native Python core:
 *   modules/native_models/l3/tokenizer.py
 *
 *   PAD, UNK, BOS, EOS = 0, 1, 2, 3
 *   BYTE_OFFSET        = 4
 *   VOCAB_SIZE         = 260
 *
 * Decoding is strict: an id outside the vocabulary throws instead of
 * silently emitting U+FFFD. Multi-byte UTF-8 sequences are decoded from
 * the byte buffer so Arabic text round-trips exactly.
 */

export const PAD = 0;
export const UNK = 1;
export const BOS = 2;
export const EOS = 3;
export const BYTE_OFFSET = 4;
export const VOCAB_SIZE = 260;

export type DecodeErrors = "strict" | "ignore";

export class ByteTokenizer {
  static readonly PAD = PAD;
  static readonly UNK = UNK;
  static readonly BOS = BOS;
  static readonly EOS = EOS;
  static readonly BYTE_OFFSET = BYTE_OFFSET;
  static readonly VOCAB_SIZE = VOCAB_SIZE;

  encode(text: string, opts: { addBos?: boolean; addEos?: boolean } = {}): number[] {
    if (typeof text !== "string") throw new TypeError("text must be string");
    const bytes = new TextEncoder().encode(text);
    const ids: number[] = new Array(bytes.length);
    for (let i = 0; i < bytes.length; i += 1) ids[i] = bytes[i] + BYTE_OFFSET;
    if (opts.addBos) ids.unshift(BOS);
    if (opts.addEos) ids.push(EOS);
    return ids;
  }

  decode(tokens: ArrayLike<number>, errors: DecodeErrors = "strict"): string {
    if (errors !== "strict" && errors !== "ignore") {
      throw new Error("errors must be strict or ignore");
    }
    const bytes: number[] = [];
    for (let i = 0; i < tokens.length; i += 1) {
      const token = Math.trunc(Number(tokens[i]));
      if (!Number.isFinite(token)) throw new Error(`token id outside vocabulary: ${tokens[i]}`);
      if (token >= BYTE_OFFSET && token < VOCAB_SIZE) {
        bytes.push(token - BYTE_OFFSET);
      } else if (token === PAD || token === UNK || token === BOS || token === EOS) {
        continue;
      } else {
        if (errors === "ignore") continue;
        throw new Error(`token id outside vocabulary: ${token}`);
      }
    }
    const buf = new Uint8Array(bytes);
    if (errors === "ignore") {
      return new TextDecoder("utf-8", { fatal: false }).decode(buf).replace(/\uFFFD/g, "");
    }
    // Strict: a truncated multi-byte sequence must fail loudly.
    return new TextDecoder("utf-8", { fatal: true }).decode(buf);
  }

  /** Decode tolerantly up to the last complete UTF-8 sequence (generation safe). */
  decodePartial(tokens: ArrayLike<number>): string {
    const bytes: number[] = [];
    for (let i = 0; i < tokens.length; i += 1) {
      const t = Math.trunc(Number(tokens[i]));
      if (t >= BYTE_OFFSET && t < VOCAB_SIZE) bytes.push(t - BYTE_OFFSET);
    }
    let end = bytes.length;
    // Trim an incomplete trailing multi-byte sequence.
    while (end > 0) {
      const b = bytes[end - 1];
      if (b < 0x80) break;
      let start = end - 1;
      while (start > 0 && (bytes[start] & 0xc0) === 0x80) start -= 1;
      const lead = bytes[start];
      let expected = 1;
      if ((lead & 0xe0) === 0xc0) expected = 2;
      else if ((lead & 0xf0) === 0xe0) expected = 3;
      else if ((lead & 0xf8) === 0xf0) expected = 4;
      if (end - start >= expected) break;
      end = start;
      break;
    }
    return new TextDecoder("utf-8", { fatal: false }).decode(new Uint8Array(bytes.slice(0, end)));
  }

  getConfig() {
    return {
      type: "native_utf8_byte",
      vocab_size: VOCAB_SIZE,
      pad_token: PAD,
      unk_token: UNK,
      bos_token: BOS,
      eos_token: EOS,
      byte_offset: BYTE_OFFSET,
      parity_with: "modules/native_models/l3/tokenizer.py",
    };
  }
}

export const tokenizer = new ByteTokenizer();
