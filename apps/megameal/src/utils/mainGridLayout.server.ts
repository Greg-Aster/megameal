import fs from 'node:fs'
import path from 'node:path'

type PostLike = {
  id?: unknown
  filePath?: unknown
  data?: {
    bannerType?: string
  }
}

export function isContentPostPage(isPostPage: boolean, post: unknown) {
  return isPostPage === true && Boolean(post)
}

export function postUsesArchiveBanner(post: PostLike | undefined) {
  return post?.data?.bannerType === 'archive'
}

function isReadableFile(candidatePath: string) {
  try {
    return fs.statSync(candidatePath).isFile()
  } catch {
    return false
  }
}

function readPostFrontmatter(post: PostLike | undefined) {
  if (typeof post?.filePath === 'string') {
    const fromEntryPath = path.resolve(process.cwd(), post.filePath)
    if (isReadableFile(fromEntryPath)) {
      return fs.readFileSync(fromEntryPath, 'utf8').split('---')[1] ?? ''
    }
  }

  if (typeof post?.id !== 'string') return ''

  const baseSourcePath = path.join(
    process.cwd(),
    'src',
    'content',
    'posts',
    post.id,
  )

  for (const candidate of [
    `${baseSourcePath}.mdx`,
    `${baseSourcePath}.md`,
    baseSourcePath,
  ]) {
    if (isReadableFile(candidate)) {
      return fs.readFileSync(candidate, 'utf8').split('---')[1] ?? ''
    }
  }

  return ''
}

export function resolvePostOneColumn(post: PostLike | undefined) {
  const rawPostFrontmatter = readPostFrontmatter(post)
  const postRequestsVisibleSidebar = /^\s*oneColumn:\s*false\s*(?:#.*)?$/m.test(
    rawPostFrontmatter,
  )

  return !postRequestsVisibleSidebar
}
