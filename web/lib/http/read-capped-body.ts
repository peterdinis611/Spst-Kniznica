/**
 * Read a request body with a hard byte cap. Content-Length is only a hint:
 * a missing or lying header must not skip the limit.
 */
export async function readCappedBytes(
  request: Request,
  maxBytes: number,
): Promise<Uint8Array | null> {
  const header = request.headers.get("content-length");
  if (header) {
    const declared = Number(header);
    if (Number.isFinite(declared) && declared > maxBytes) return null;
  }

  if (request.body) {
    const reader = request.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    const packed = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      packed.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return packed;
  }

  const withBuffer = request as Request & {
    arrayBuffer?: () => Promise<ArrayBuffer>;
    text?: () => Promise<string>;
  };

  if (typeof withBuffer.arrayBuffer === "function") {
    const buf = new Uint8Array(await withBuffer.arrayBuffer());
    return buf.byteLength > maxBytes ? null : buf;
  }

  if (typeof withBuffer.text === "function") {
    const text = await withBuffer.text();
    const buf = new TextEncoder().encode(text);
    return buf.byteLength > maxBytes ? null : buf;
  }

  return new Uint8Array();
}

export async function readCappedText(
  request: Request,
  maxBytes: number,
): Promise<string | null> {
  const bytes = await readCappedBytes(request, maxBytes);
  if (!bytes) return null;
  return new TextDecoder().decode(bytes);
}

export async function readCappedJson(
  request: Request,
  maxBytes: number,
): Promise<unknown | null> {
  const text = await readCappedText(request, maxBytes);
  if (text === null) return null;
  if (!text.trim()) return {};
  return JSON.parse(text) as unknown;
}
