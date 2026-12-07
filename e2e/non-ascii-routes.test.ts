import { expect, test, type APIRequestContext } from '@playwright/test'
import { setupPerFileApp, type TestAppInstance } from './helpers/app-instance'

/**
 * 中文等非 ASCII 路径的前台访问回归用例。
 *
 * Next.js 传给路由的参数形式并不统一（页面组件 / proxy 为百分号编码，generateMetadata 为原文），
 * 而数据库存的是原文。升级 Next 后这里最容易悄悄回归成全部 404，因此覆盖：
 * 标签、分类、文章、自定义页面（含 blank 模板）、页面标题与重定向规则。
 */

const TAG_SLUG = '中文标签'
const CATEGORY_SLUG = '中文分类'
const POST_SLUG = '中文文章'
const PAGE_PATH = '关于/中文页面'
const BLANK_PATH = '中文纯文本'

async function postJson<T = unknown>(api: APIRequestContext, url: string, data: unknown) {
  const response = await api.post(url, { data, failOnStatusCode: false })
  const json = (await response.json()) as { success: boolean; data?: T; code?: string }
  if (!response.ok() || !json.success) {
    throw new Error(`POST ${url} failed: ${response.status()} ${json.code ?? ''}`)
  }
  return json.data as T
}

function richText(text: string) {
  const html = `<p>${text}</p>`
  return { contentType: 'richtext', contentRaw: html, contentHtml: html, contentText: text }
}

/** 浏览器发出的 URL 会对中文做百分号编码，这里保持一致 */
function encodePath(rawPath: string): string {
  return rawPath.split('/').map(encodeURIComponent).join('/')
}

test.describe('中文路径访问', () => {
  let app: TestAppInstance

  test.beforeAll(async ({ browserName: _browserName }, testInfo) => {
    app = await setupPerFileApp(testInfo, { label: 'non-ascii-routes' })
    const api = app.request

    const tag = await postJson<{ id: number }>(api, '/api/tags', {
      name: 'E2E 中文标签',
      slug: TAG_SLUG,
    })
    const category = await postJson<{ id: number }>(api, '/api/categories', {
      name: 'E2E 中文分类',
      slug: CATEGORY_SLUG,
    })

    await postJson(api, '/api/posts', {
      title: 'E2E 中文文章标题',
      slug: POST_SLUG,
      ...richText('中文文章正文'),
      excerpt: '',
      status: 'published',
      categoryId: category.id,
      tagIds: [tag.id],
      tagNames: [],
      allowComment: true,
      showComments: true,
      pinned: false,
      coverImage: null,
      seoTitle: '',
      seoDescription: '',
    })

    const pageBase = { status: 'published', seoTitle: '', seoDescription: '' }
    await postJson(api, '/api/pages', {
      ...pageBase,
      title: 'E2E 中文页面标题',
      path: PAGE_PATH,
      template: 'default',
      mimeType: '',
      ...richText('中文页面正文'),
    })
    await postJson(api, '/api/pages', {
      ...pageBase,
      title: 'E2E 中文纯文本',
      path: BLANK_PATH,
      template: 'blank',
      mimeType: 'text/plain',
      contentType: 'richtext',
      contentRaw: 'raw-中文-content',
      contentHtml: 'raw-中文-content',
      contentText: 'raw-中文-content',
    })

    // 规则直接用中文原文书写，跳转目标也含中文
    await postJson(api, '/api/redirect-rules', {
      pathRegex: '^/tag/旧中文标签$',
      redirectTo: `/tag/${TAG_SLUG}`,
      redirectType: '301',
      memo: null,
    })
  })

  test.afterAll(async () => {
    await app?.cleanup({ removeArtifacts: true })
  })

  async function getHtml(rawPath: string) {
    const res = await fetch(`${app.baseURL}${encodePath(rawPath)}`, {
      headers: { Accept: 'text/html' },
      redirect: 'manual',
    })
    return { res, html: await res.text() }
  }

  test('中文标签页可以访问，标题与文章列表正确', async () => {
    const { res, html } = await getHtml(`/tag/${TAG_SLUG}`)

    expect(res.status).toBe(200)
    expect(html).toMatch(/<title>[^<]*E2E 中文标签[^<]*<\/title>/)
    expect(html).toContain('E2E 中文文章标题')
  })

  test('中文分类页可以访问，标题与文章列表正确', async () => {
    const { res, html } = await getHtml(`/category/${CATEGORY_SLUG}`)

    expect(res.status).toBe(200)
    expect(html).toMatch(/<title>[^<]*E2E 中文分类[^<]*<\/title>/)
    expect(html).toContain('E2E 中文文章标题')
  })

  test('中文 slug 的文章可以访问', async () => {
    const { res, html } = await getHtml(`/posts/${POST_SLUG}`)

    expect(res.status).toBe(200)
    expect(html).toMatch(/<title>[^<]*E2E 中文文章标题[^<]*<\/title>/)
    expect(html).toContain('中文文章正文')
  })

  test('中文路径的自定义页面可以访问', async () => {
    const { res, html } = await getHtml(`/${PAGE_PATH}`)

    expect(res.status).toBe(200)
    expect(html).toMatch(/<title>[^<]*E2E 中文页面标题[^<]*<\/title>/)
    expect(html).toContain('中文页面正文')
  })

  test('中文路径的 blank 页面由 proxy 原样输出', async () => {
    const res = await fetch(`${app.baseURL}${encodePath(`/${BLANK_PATH}`)}`)

    expect(res.status).toBe(200)
    expect(res.headers.get('content-type')).toBe('text/plain; charset=utf-8')
    expect(await res.text()).toBe('raw-中文-content')
  })

  test('中文书写的重定向规则可以命中，跳转目标被正确编码', async () => {
    const { res } = await getHtml('/tag/旧中文标签')

    expect(res.status).toBe(308)
    expect(res.headers.get('location')).toBe(encodePath(`/tag/${TAG_SLUG}`))
  })

  test('浏览器中直接打开中文标签页正常渲染', async ({ browser }) => {
    const context = await browser.newContext(app.browserContextOptions)
    const page = await context.newPage()
    try {
      const response = await page.goto(`${app.baseURL}/tag/${TAG_SLUG}`)

      expect(response?.status()).toBe(200)
      await expect(page).toHaveTitle(/E2E 中文标签/)
      await expect(page.getByText('E2E 中文文章标题').first()).toBeVisible()
    } finally {
      await context.close()
    }
  })
})
