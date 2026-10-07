export function detectImageType(bytes: Uint8Array) {
  const startsWith = (...sig: number[]) => sig.every((value, index) => bytes[index] === value);
  if (startsWith(0xff, 0xd8, 0xff)) return { mimeType: "image/jpeg", extension: "jpg" } as const;
  if (startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return { mimeType: "image/png", extension: "png" } as const;
  // RIFF....WEBP
  if (startsWith(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50) {
    return { mimeType: "image/webp", extension: "webp" } as const;
  }
  return null;
}
