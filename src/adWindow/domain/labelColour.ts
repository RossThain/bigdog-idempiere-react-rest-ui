// ZK's MLabel.calculateHexColor: a label's automatic colour, picked from its name the way the
// server picks it (Java's UUID.nameUUIDFromBytes, then String.hashCode of its text), so a label
// has the same colour in both. Plain TypeScript.

const VIVID_COLORS = [
    "#FFB300", "#FF6800", "#A6BDD7", "#CEA262", "#007D34", "#F6768E", "#00538A", "#FF7A5C",
    "#53377A", "#FF8E00", "#B32851", "#F4C800", "#93AA00", "#F13A13", "#1EABAF", "#3178C1",
    "#B83140", "#0C1326", "#C71BEF", "#4600AE", "#21AA1F", "#1238C1", "#0C8077", "#3F5CE3",
    "#1A5300", "#0CA452", "#A77A42", "#293C8D", "#F8155D", "#49C600", "#803120", "#8C0D22",
];

const S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0);

export const md5 = (bytes: Uint8Array): Uint8Array => {
    const length = ((bytes.length + 8) >> 6) * 64 + 64;
    const data = new Uint8Array(length);
    data.set(bytes);
    data[bytes.length] = 0x80;
    const view = new DataView(data.buffer);
    view.setUint32(length - 8, (bytes.length * 8) >>> 0, true);
    view.setUint32(length - 4, Math.floor(bytes.length / 0x20000000), true);
    let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
    for(let chunk = 0; chunk < length; chunk += 64) {
        let a = a0, b = b0, c = c0, d = d0;
        for(let i = 0; i < 64; i++) {
            let f: number, g: number;
            if(i < 16) { f = (b & c) | (~b & d); g = i; }
            else if(i < 32) { f = (d & b) | (~d & c); g = (5 * i + 1) % 16; }
            else if(i < 48) { f = b ^ c ^ d; g = (3 * i + 5) % 16; }
            else { f = c ^ (b | ~d); g = (7 * i) % 16; }
            f = (f + a + K[i] + view.getUint32(chunk + g * 4, true)) >>> 0;
            a = d; d = c; c = b;
            b = (b + ((f << S[i]) | (f >>> (32 - S[i])))) >>> 0;
        }
        a0 = (a0 + a) >>> 0; b0 = (b0 + b) >>> 0; c0 = (c0 + c) >>> 0; d0 = (d0 + d) >>> 0;
    }
    const out = new DataView(new ArrayBuffer(16));
    [a0, b0, c0, d0].forEach((word, i) => out.setUint32(i * 4, word, true));
    return new Uint8Array(out.buffer);
}

// Java's UUID.nameUUIDFromBytes(text.getBytes()).toString(), the platform charset being UTF-8.
export const nameUuid = (text: string): string => {
    const hash = md5(new TextEncoder().encode(text));
    hash[6] = (hash[6] & 0x0f) | 0x30;
    hash[8] = (hash[8] & 0x3f) | 0x80;
    const hex = [...hash].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const javaHashCode = (text: string): number => {
    let hash = 0;
    for(let i = 0; i < text.length; i++) hash = (Math.imul(hash, 31) + text.charCodeAt(i)) | 0;
    return hash;
}

export const labelColour = (name: string): string =>
    VIVID_COLORS[Math.abs(javaHashCode(nameUuid(name)) % VIVID_COLORS.length)];
