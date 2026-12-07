import { describe, expect, it, vi } from 'vitest'
import { decodeRouteParam, findByRouteParam } from './decode-route-param'

describe('decodeRouteParam', () => {
  it('解码百分号编码的中文与空格', () => {
    expect(decodeRouteParam('%E5%88%86%E5%BD%A2')).toBe('分形')
    expect(decodeRouteParam('%E5%85%B3%E4%BA%8E/raw')).toBe('关于/raw')
    expect(decodeRouteParam('a%20b.txt')).toBe('a b.txt')
  })

  it('对已解码或纯 ASCII 的值保持不变', () => {
    expect(decodeRouteParam('分形')).toBe('分形')
    expect(decodeRouteParam('hello-world')).toBe('hello-world')
  })

  it('格式错误的编码返回 null', () => {
    expect(decodeRouteParam('%E4%B8')).toBeNull()
    expect(decodeRouteParam('%zz')).toBeNull()
  })
})

describe('findByRouteParam', () => {
  // 模拟数据库：key 为原文 slug
  const store: Record<string, string> = { 分形: 'tag-zh', 'c%41': 'tag-pct', cA: 'tag-ca' }
  const finder = vi.fn(async (key: string) => store[key] ?? null)

  it('编码形式的参数（页面组件）按解码值命中', async () => {
    expect(await findByRouteParam('%E5%88%86%E5%BD%A2', finder)).toBe('tag-zh')
  })

  it('已解码的参数（generateMetadata）直接命中，只查一次', async () => {
    finder.mockClear()
    expect(await findByRouteParam('分形', finder)).toBe('tag-zh')
    expect(finder).toHaveBeenCalledTimes(1)
  })

  it('含字面 % 的 slug 在两种参数形式下都能命中', async () => {
    // 页面组件拿到编码形式 c%2541，解码后为原文 c%41
    expect(await findByRouteParam('c%2541', finder)).toBe('tag-pct')
    // generateMetadata 拿到已解码的 c%41：解码值 cA 优先，查不到时才回退原值
    const onlyPct = vi.fn(async (key: string) => (key === 'c%41' ? 'tag-pct' : null))
    expect(await findByRouteParam('c%41', onlyPct)).toBe('tag-pct')
    expect(onlyPct).toHaveBeenCalledWith('cA')
  })

  it('编码非法时只按原值查询', async () => {
    finder.mockClear()
    expect(await findByRouteParam('%E4%B8', finder)).toBeNull()
    expect(finder).toHaveBeenCalledTimes(1)
    expect(finder).toHaveBeenCalledWith('%E4%B8')
  })
})
