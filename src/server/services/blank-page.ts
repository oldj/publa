/**
 * blank 模板页面查询：命中时由 proxy 直接返回原始内容，绕过 Next.js 渲染管线。
 * proxy 运行在 Node.js runtime，直接查库，避免再发起一次自调用 HTTP 请求
 * （Serverless 部署下那次自调用会额外触发一次函数调用乃至冷启动）。
 */
import { getUserByToken } from '@/server/auth'
import { getPublishedPageByPath } from './pages'
import { getPreviewPage, parsePreviewId } from './preview'

export interface BlankPageContent {
  html: string
  mimeType: string
}

/**
 * 按路径（不含开头的 /）查找 blank 模板页面，未命中返回 null。
 * 预览路径需要有效登录 token。
 */
export async function findBlankPage(
  path: string,
  token?: string,
): Promise<BlankPageContent | null> {
  if (!path) return null

  const previewId = parsePreviewId(path)
  if (previewId !== null) {
    if (!token || !(await getUserByToken(token))) return null
    const page = await getPreviewPage(previewId)
    return page?.template === 'blank' ? { html: page.contentHtml, mimeType: page.mimeType } : null
  }

  const page = await getPublishedPageByPath(path)
  if (page?.template !== 'blank') return null
  return { html: page.contentHtml ?? '', mimeType: page.mimeType ?? '' }
}
