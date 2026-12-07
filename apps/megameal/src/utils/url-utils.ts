import i18nKey from '@i18n/i18nKey'
import { i18n } from '@i18n/translation'

export function pathsEqual(path1: string, path2: string): boolean {
  const normalizedPath1 = path1.replace(/^\/|\/$/g, '').toLowerCase()
  const normalizedPath2 = path2.replace(/^\/|\/$/g, '').toLowerCase()
  return normalizedPath1 === normalizedPath2
}

export function joinUrl(...parts: string[]): string {
  const joined = parts.join('/')
  return joined.replace(/\/+/g, '/')
}

export function getPostUrlBySlug(slug: string): string {
  return joinUrl(import.meta.env.BASE_URL, `/posts/${slug}/`)
}

export function getCategoryUrl(category: string): string {
  if (category === i18n(i18nKey.uncategorized)) {
    return joinUrl(import.meta.env.BASE_URL, '/archive/category/uncategorized/')
  }
  return joinUrl(
    import.meta.env.BASE_URL,
    `/archive/category/${category.toLowerCase()}/`,
  )
}

export function getTagUrl(tag: string): string {
  return joinUrl(import.meta.env.BASE_URL, `/archive/tag/${tag.toLowerCase()}/`)
}

export function getDir(path: string): string {
  const lastSlashIndex = path.lastIndexOf('/')
  if (lastSlashIndex < 0) {
    return '/'
  }
  return path.substring(0, lastSlashIndex + 1)
}

export function url(path: string, baseUrl = import.meta.env.BASE_URL): string {
  return joinUrl('', baseUrl, path)
}
