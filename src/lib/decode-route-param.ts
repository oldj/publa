/**
 * 安全解码路由参数 / 路径片段。格式错误的编码（如 `%E4%B8`、`%zz`）返回 null，避免抛出 URIError。
 * 对不含 `%` 的原文调用是幂等的。
 */
export function decodeRouteParam(value: string): string | null {
  try {
    return decodeURIComponent(value)
  } catch {
    return null
  }
}

/**
 * 按路由参数查找记录：先用解码值查，查不到再用原值查。
 *
 * 数据库中的 slug / path 存的是原文，而 Next.js（16.4.x 实测）传入的参数形式并不统一：
 * 页面组件与 proxy 的 nextUrl.pathname 是百分号编码形式（`%E5%88%86%E5%BD%A2`），
 * generateMetadata 与 Route Handler 却是已解码的原文。只解码一次的写法会让含字面 `%` 的 slug
 * 在其中一侧查不到，因此不对参数形式做假设，两种都尝试。
 * 仅在值含 `%` 且首次未命中时才多一次查询。
 */
export async function findByRouteParam<T>(
  value: string,
  finder: (key: string) => Promise<T | null | undefined>,
): Promise<T | null> {
  const decoded = decodeRouteParam(value)
  if (decoded !== null && decoded !== value) {
    const found = await finder(decoded)
    if (found) return found
  }
  return (await finder(value)) ?? null
}
