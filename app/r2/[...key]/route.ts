import { env, waitUntil } from "cloudflare:workers";

const MIME_BY_EXT: Record<string, string> = {
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".bin": "application/octet-stream",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ktx2": "image/ktx2",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
};

const CACHE_CONTROL = "public, max-age=86400, s-maxage=604800, stale-while-revalidate=2592000";

function contentTypeFor(key: string): string {
  const dot = key.lastIndexOf(".");
  if (dot < 0) return "application/octet-stream";
  return MIME_BY_EXT[key.slice(dot).toLowerCase()] ?? "application/octet-stream";
}

function sanitizeKey(segments: string[]): string | null {
  if (!segments.length) return null;
  for (const seg of segments) {
    if (!seg || seg === "." || seg === ".." || seg.includes("\\") || seg.includes("\0")) {
      return null;
    }
  }
  return segments.join("/");
}

function hasBody(object: R2Object | R2ObjectBody): object is R2ObjectBody {
  return "body" in object && object.body != null;
}

function edgeCache(): Cache | undefined {
  return (globalThis.caches as (CacheStorage & { default?: Cache }) | undefined)?.default;
}

function contentRangeHeader(object: R2Object): string | null {
  const range = object.range;
  if (!range) return null;
  if ("suffix" in range) {
    const start = Math.max(0, object.size - range.suffix);
    return `bytes ${start}-${object.size - 1}/${object.size}`;
  }
  const start = range.offset ?? 0;
  const end = range.length !== undefined ? start + range.length - 1 : object.size - 1;
  return `bytes ${start}-${Math.min(end, object.size - 1)}/${object.size}`;
}

async function fallbackAsset(request: Request, objectKey: string): Promise<Response> {
  const assetUrl = new URL(`/${objectKey}`, request.url);
  const res = await env.ASSETS.fetch(new Request(assetUrl, { method: request.method }));
  if (!res.ok) return new Response("Not Found", { status: 404 });
  const headers = new Headers(res.headers);
  if (!headers.has("Content-Type")) headers.set("Content-Type", contentTypeFor(objectKey));
  if (!headers.has("Cache-Control")) headers.set("Cache-Control", CACHE_CONTROL);
  headers.set("X-Asset-Source", "static-fallback");
  return new Response(request.method === "HEAD" ? null : res.body, {
    status: res.status,
    headers,
  });
}

async function handle(request: Request, params: Promise<{ key: string[] }>): Promise<Response> {
  const { key } = await params;
  const objectKey = sanitizeKey(key);
  if (!objectKey) return new Response("Bad Request", { status: 400 });

  const isHead = request.method === "HEAD";
  const hasRange = request.headers.has("Range");
  const cache = !hasRange ? edgeCache() : undefined;
  const cacheKey = cache ? new Request(new URL(request.url).toString(), { method: "GET" }) : undefined;

  if (cache && cacheKey) {
    const hit = await cache.match(cacheKey);
    if (hit) {
      const ifNoneMatch = request.headers.get("If-None-Match");
      const etag = hit.headers.get("ETag");
      if (ifNoneMatch && etag && ifNoneMatch === etag) {
        return new Response(null, { status: 304, headers: hit.headers });
      }
      return isHead ? new Response(null, { status: hit.status, headers: hit.headers }) : hit;
    }
  }

  const object = isHead
    ? await env.ASSETS_BUCKET.head(objectKey)
    : await env.ASSETS_BUCKET.get(objectKey, {
        onlyIf: request.headers,
        range: hasRange ? request.headers : undefined,
      });

  if (!object) {
    return fallbackAsset(request, objectKey);
  }

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  if (!headers.has("Content-Type")) headers.set("Content-Type", contentTypeFor(objectKey));
  headers.set("ETag", object.httpEtag);
  headers.set("Cache-Control", CACHE_CONTROL);
  headers.set("Accept-Ranges", "bytes");
  headers.set("X-Asset-Source", "r2");

  if (isHead) {
    const ifNoneMatch = request.headers.get("If-None-Match");
    if (ifNoneMatch && ifNoneMatch === object.httpEtag) {
      return new Response(null, { status: 304, headers });
    }
    headers.set("Content-Length", String(object.size));
    return new Response(null, { status: 200, headers });
  }

  if (!hasBody(object)) {
    return new Response(null, { status: 304, headers });
  }

  const rangeHeader = hasRange ? contentRangeHeader(object) : null;
  const status = rangeHeader ? 206 : 200;
  if (rangeHeader) headers.set("Content-Range", rangeHeader);
  else headers.set("Content-Length", String(object.size));

  const response = new Response(object.body as unknown as BodyInit, { status, headers });
  if (cache && cacheKey && status === 200) {
    waitUntil(cache.put(cacheKey, response.clone()));
  }
  return response;
}

export function GET(request: Request, context: { params: Promise<{ key: string[] }> }) {
  return handle(request, context.params);
}

export function HEAD(request: Request, context: { params: Promise<{ key: string[] }> }) {
  return handle(request, context.params);
}
