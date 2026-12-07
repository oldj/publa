import PostListPage from '@/components/post-list-page'
import { getServerTranslator } from '@/i18n/server'
import BasicLayout from '@/layouts/basic'
import contentSummary from '@/lib/contentSummary'
import { findByRouteParam } from '@/lib/decode-route-param'
import { redirectOrNotFound } from '@/server/lib/frontend-404'
import { getCategoryBySlug } from '@/server/services/categories'
import { getFrontendPosts } from '@/server/services/posts-frontend'
import { IconChevronLeft } from '@tabler/icons-react'
import { Metadata } from 'next'
import Link from 'next/link'
import type { IPost } from 'typings'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { t } = await getServerTranslator('frontend')
  const { slug } = await params
  // params 可能是编码形式也可能已解码（页面与 metadata 不一致），两种都尝试
  const category = await findByRouteParam(slug, getCategoryBySlug)
  return {
    title: category
      ? `${t('posts.categoryPrefix')}${category.seoTitle || category.name}`
      : t('taxonomy.categoryNotFound'),
    description: category?.seoDescription || undefined,
  }
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>
  searchParams: Promise<{ page?: string }>
}) {
  const { t } = await getServerTranslator('frontend')
  const { slug } = await params
  const { page } = await searchParams
  // params 可能是编码形式也可能已解码（页面与 metadata 不一致），两种都尝试
  const category = await findByRouteParam(slug, getCategoryBySlug)
  if (!category) {
    return redirectOrNotFound(`/category/${slug}`)
  }

  const posts = await getFrontendPosts({
    page: Number(page || 1),
    categoryId: category.id,
  })

  posts.items = posts.items.map((item: IPost) => {
    item.html = contentSummary(item.html)
    item.comments = []
    return item
  })

  return (
    <BasicLayout>
      <div style={{ maxWidth: 720, margin: '0 auto', padding: '20px 0' }}>
        <h1 style={{ fontSize: 24, marginBottom: 8 }}>
          <span style={{ color: '#888' }}>{t('posts.categoryPrefix')}</span>
          {category.name}
        </h1>
        <div style={{ marginBottom: 20 }}>
          <Link href="/posts/list" style={{ fontSize: 14, color: '#666' }}>
            <IconChevronLeft size={14} style={{ verticalAlign: 'middle' }} />
            {t('taxonomy.backToAllPosts')}
          </Link>
        </div>
        <PostListPage data={posts} />
      </div>
    </BasicLayout>
  )
}
