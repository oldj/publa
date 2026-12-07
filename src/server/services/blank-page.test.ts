import { contents } from '@/server/db/schema'
import { setupTestDb, testDb } from '@/server/services/__test__/setup'
import { eq } from 'drizzle-orm'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// auth 模块顶层引用 next/headers，测试环境下替换为空实现
vi.mock('next/headers', () => ({ cookies: vi.fn() }))

// 依赖 db 的模块需在 setup（内部 mock 了 db）之后动态引入，避免 import 排序打乱顺序
const { seed } = await import('@/server/db/seed')
const { createToken } = await import('@/server/auth')
const { findBlankPage } = await import('./blank-page')

async function getRobotsPageId(): Promise<number> {
  const [row] = await testDb
    .select({ id: contents.id })
    .from(contents)
    .where(eq(contents.path, 'robots.txt'))
  return row.id
}

describe('findBlankPage', () => {
  beforeEach(async () => {
    await setupTestDb()
    await seed()
  })

  it('初始化后的 robots.txt 返回纯文本内容', async () => {
    expect(await findBlankPage('robots.txt')).toEqual({
      html: 'User-agent: *\nDisallow:',
      mimeType: 'text/plain',
    })
  })

  it('不存在的路径或空路径返回 null', async () => {
    expect(await findBlankPage('no-such-page')).toBeNull()
    expect(await findBlankPage('')).toBeNull()
  })

  it('预览路径未登录时返回 null', async () => {
    const id = await getRobotsPageId()
    expect(await findBlankPage(`--preview-${id}`)).toBeNull()
    expect(await findBlankPage(`--preview-${id}`, 'invalid-token')).toBeNull()
  })

  it('预览路径携带有效 token 时返回 blank 内容', async () => {
    const id = await getRobotsPageId()
    const token = await createToken({ id: 2, username: 'editor', role: 'editor' })
    expect(await findBlankPage(`--preview-${id}`, token)).toEqual({
      html: 'User-agent: *\nDisallow:',
      mimeType: 'text/plain',
    })
  })
})
