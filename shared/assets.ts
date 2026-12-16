const defaultBase = (process.env.NEXT_PUBLIC_ASSET_BASE_URL ?? "").trim().replace(/\/+$/, "");

/**
 * Resolve a binary 3D/terrain/texture asset path.
 * Uses local `public/` paths when `NEXT_PUBLIC_ASSET_BASE_URL` is unset,
 * and resolves against the Cloudflare R2 public custom domain when configured.
 */
export function assetUrl(path: string, base = defaultBase): string {
  const cleanBase = base.trim().replace(/\/+$/, "");
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return cleanBase ? `${cleanBase}${normalized}` : normalized;
}
