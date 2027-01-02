import { copyFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitepress'

const repoUrl = 'https://github.com/BlueHeartsWorkShop/typed-query-keys'
const base = '/typed-query-keys/'
const siteUrl = `https://blueheartsworkshop.github.io${base}`

const pages = [
  ['guide', 'Guide', '가이드'],
  ['yaml-spec', 'YAML Spec', 'YAML 스펙'],
  ['tanstack-query', 'TanStack Query v5', 'TanStack Query v5'],
  ['canonicalization-and-matching', 'Canonicalization and Matching', '정규화와 매칭'],
  ['comparison', 'Comparison', '비교'],
  ['api', 'API Reference', 'API 레퍼런스'],
  ['releasing', 'Releasing', '릴리스'],
] as const

function navigation(ko = false) {
  return pages.map(([slug, en, kr]) => ({
    text: ko ? kr : en,
    link: `${ko ? '/ko' : ''}/${slug}`,
  }))
}

const en = navigation()
const ko = navigation(true)

export default defineConfig({
  base,
  cleanUrls: true,
  // Serve the JSON Schema at its `$id` URL without keeping a second copy in docs/public.
  buildEnd({ outDir }) {
    mkdirSync(join(outDir, 'schema'), { recursive: true })
    copyFileSync(
      fileURLToPath(new URL('../../schema/query-keys.schema.json', import.meta.url)),
      join(outDir, 'schema', 'query-keys.schema.json'),
    )
  },
  lastUpdated: true,
  title: 'typed-query-keys',
  description: 'Build, canonicalize, and match type-safe query keys with zero runtime dependencies.',
  sitemap: { hostname: siteUrl },
  rewrites: { ':page.ko.md': 'ko/:page.md' },

  head: [
    ['meta', { property: 'og:image', content: `${siteUrl}og-image.png` }],
    ['meta', { property: 'og:image:width', content: '1200' }],
    ['meta', { property: 'og:image:height', content: '630' }],
    ['meta', { name: 'twitter:image', content: `${siteUrl}og-image.png` }],
    ['link', { rel: 'icon', type: 'image/svg+xml', href: `${base}favicon.svg` }],
    ['meta', { name: 'theme-color', content: '#233a78' }],
    ['meta', { name: 'author', content: 'BlueHeartsWorkShop' }],
    ['meta', { property: 'og:site_name', content: 'typed-query-keys' }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
  ],

  transformHead({ pageData, title, description }) {
    const path = pageData.relativePath.replace(/(?:^|\/)index\.md$/, (match) =>
      match.startsWith('/') ? '/' : '',
    ).replace(/\.md$/, '')
    const isKo = path.startsWith('ko/')
    const page = isKo ? path.slice(3) : path
    const english = `${siteUrl}${page}`
    const korean = `${siteUrl}ko/${page}`
    const canonical = isKo ? korean : english

    return [
      ['link', { rel: 'canonical', href: canonical }],
      ['link', { rel: 'alternate', hreflang: 'en', href: english }],
      ['link', { rel: 'alternate', hreflang: 'ko', href: korean }],
      ['link', { rel: 'alternate', hreflang: 'x-default', href: english }],
      ['meta', { property: 'og:type', content: page ? 'article' : 'website' }],
      ['meta', { property: 'og:url', content: canonical }],
      ['meta', { property: 'og:title', content: title }],
      ['meta', { property: 'og:description', content: description }],
      ['meta', { property: 'og:locale', content: isKo ? 'ko_KR' : 'en_US' }],
      ['meta', { property: 'og:locale:alternate', content: isKo ? 'en_US' : 'ko_KR' }],
      ['meta', { name: 'twitter:title', content: title }],
      ['meta', { name: 'twitter:description', content: description }],
    ]
  },

  locales: {
    root: {
      label: 'English',
      lang: 'en',
      themeConfig: {
        nav: [en[0], en[2], en[5]],
        sidebar: [
          { text: 'Guide', items: en.slice(0, 5) },
          { text: 'Reference', items: en.slice(5) },
        ],
        editLink: { pattern: `${repoUrl}/edit/main/docs/:path`, text: 'Edit this page on GitHub' },
        footer: { message: 'Released under the MIT License.', copyright: 'Copyright © BlueHeartsWorkShop' },
      },
    },
    ko: {
      label: '한국어',
      lang: 'ko',
      link: '/ko/',
      description: '런타임 의존성 없이 타입 안전한 쿼리 키를 만들고 정규화하고 비교합니다.',
      themeConfig: {
        nav: [ko[0], ko[2], ko[5]],
        sidebar: [
          { text: '가이드', items: ko.slice(0, 5) },
          { text: '레퍼런스', items: ko.slice(5) },
        ],
        outline: { label: '이 페이지 목차' },
        docFooter: { prev: '이전 페이지', next: '다음 페이지' },
        lastUpdated: { text: '마지막 수정' },
        returnToTopLabel: '맨 위로',
        sidebarMenuLabel: '메뉴',
        darkModeSwitchLabel: '테마',
        editLink: { pattern: `${repoUrl}/edit/main/docs/:path`, text: 'GitHub에서 이 페이지 수정하기' },
        footer: { message: 'MIT 라이선스로 배포됩니다.', copyright: 'Copyright © BlueHeartsWorkShop' },
      },
    },
  },

  themeConfig: {
    socialLinks: [{ icon: 'github', link: repoUrl }],
    search: {
      provider: 'local',
      options: {
        locales: {
          ko: {
            translations: {
              button: { buttonText: '검색', buttonAriaLabel: '문서 검색' },
              modal: {
                noResultsText: '검색 결과 없음',
                resetButtonTitle: '검색어 지우기',
                footer: { selectText: '선택', navigateText: '이동', closeText: '닫기' },
              },
            },
          },
        },
      },
    },
  },

  markdown: {
    config(md) {
      // Keep links valid on GitHub and resolve them against the rewritten routes in VitePress.
      md.core.ruler.after('inline', 'rewrite-bilingual-links', (state) => {
        const relativePath: string = state.env.relativePath ?? ''
        const isKo = relativePath.startsWith('ko/') || relativePath.endsWith('.ko.md')

        for (const block of state.tokens) {
          for (const token of block.children ?? []) {
            if (token.type !== 'link_open') continue
            const href = token.attrGet('href')
            const match = href?.match(/^\.\/([^#?/]+?)(\.ko)?\.md([#?].*)?$/)
            if (!match) continue
            const [, page, korean, suffix = ''] = match
            if (korean || isKo) {
              token.attrSet('href', `${korean ? '/ko' : ''}/${page}.md${suffix}`)
            }
          }
        }
      })
    },
  },
})
