import { beforeEach, describe, expect, it, vi } from 'vitest'

const { mockGetTagBySlug, mockRedirectOrNotFound } = vi.hoisted(() => ({
  mockGetTagBySlug: vi.fn(),
  mockRedirectOrNotFound: vi.fn(),
}))

vi.mock('@/server/services/tags', () => ({
  getTagBySlug: mockGetTagBySlug,
}))

vi.mock('@/server/lib/frontend-404', () => ({
  redirectOrNotFound: mockRedirectOrNotFound,
}))

vi.mock('@/components/post-list-page', () => ({
  default: () => null,
}))

vi.mock('@/layouts/basic', () => ({
  default: ({ children }: { children: unknown }) => children,
}))

const { default: TagPage } = await import('./page')

describe('src/app/tag/[slug]/page', () => {
  beforeEach(() => {
    mockGetTagBySlug.mockReset()
    mockRedirectOrNotFound.mockReset()
  })

  it('标签不存在时会先尝试跳转规则', async () => {
    mockGetTagBySlug.mockResolvedValue(null)
    mockRedirectOrNotFound.mockRejectedValue(new Error('REDIRECT'))

    await expect(
      TagPage({
        params: Promise.resolve({ slug: 'missing' }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow('REDIRECT')

    expect(mockRedirectOrNotFound).toHaveBeenCalledWith('/tag/missing')
  })

  it('百分号编码的中文 slug 解码后再查询，跳转规则仍用原始路径', async () => {
    mockGetTagBySlug.mockResolvedValue(null)
    mockRedirectOrNotFound.mockRejectedValue(new Error('REDIRECT'))

    await expect(
      TagPage({
        params: Promise.resolve({ slug: '%E5%88%86%E5%BD%A2' }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow('REDIRECT')

    expect(mockGetTagBySlug).toHaveBeenCalledWith('分形')
    expect(mockRedirectOrNotFound).toHaveBeenCalledWith('/tag/%E5%88%86%E5%BD%A2')
  })

  it('编码非法的 slug 按原值查询，不会抛错', async () => {
    mockRedirectOrNotFound.mockRejectedValue(new Error('REDIRECT'))

    await expect(
      TagPage({
        params: Promise.resolve({ slug: '%E4%B8' }),
        searchParams: Promise.resolve({}),
      }),
    ).rejects.toThrow('REDIRECT')

    expect(mockGetTagBySlug).toHaveBeenCalledTimes(1)
    expect(mockGetTagBySlug).toHaveBeenCalledWith('%E4%B8')
  })
})
