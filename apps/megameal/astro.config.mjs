import sitemap from "@astrojs/sitemap";
import svelte from "@astrojs/svelte";
import tailwind from "@astrojs/tailwind";
import Compress, { Default as CompressDefaults } from "astro-compress";
import icon from "astro-icon";
import { defineConfig } from "astro/config";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import rehypeComponents from "rehype-components";
import rehypeKatex from "rehype-katex";
import rehypeSlug from "rehype-slug";
import remarkDirective from "remark-directive";
import remarkGithubAdmonitionsToDirectives from "remark-github-admonitions-to-directives";
import remarkMath from "remark-math";
import remarkSectionize from "remark-sectionize";
import { AdmonitionComponent } from "./src/plugins/rehype-component-admonition.mjs";
import { GithubCardComponent } from "./src/plugins/rehype-component-github-card.mjs";
import { parseDirectiveNode } from "./src/plugins/remark-directive-rehype.js";
import { remarkExcerpt } from "./src/plugins/remark-excerpt.js";
import { remarkReadingTime } from "./src/plugins/remark-reading-time.mjs";
import mdx from "@astrojs/mdx";

// CORS middleware for public feed/API routes.
const corsMiddleware = () => {
  return {
    name: 'cors-middleware',
    hooks: {
      'astro:server:setup': ({ server }) => {
        server.middlewares.use((req, res, next) => {
          if (req.url.includes('/rss.xml') ||
              req.url.includes('/feed.xml') ||
              req.url.includes('/feed') ||
              req.url.includes('/rss') ||
              req.url.includes('/atom.xml') ||
              req.url.includes('/api/')) {
            res.setHeader('Access-Control-Allow-Origin', '*');
            res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
            res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
            if (req.method === 'OPTIONS') {
              res.statusCode = 204;
              return res.end();
            }
          }
          next();
        });
      },
    }
  };
};

const site = process.env.SITE_URL || 'https://megameal.org';
const base = process.env.SITE_BASE || '/';
const htmlMinifierDefaults = CompressDefaults.HTML['html-minifier-terser'];

function manualVendorChunks(id) {
  const normalizedId = id.replaceAll('\\', '/');

  if (normalizedId.includes('node_modules')) {
    if (normalizedId.includes('photoswipe')) return 'vendor-photoswipe';
    if (normalizedId.includes('markdown-it')) return 'vendor-markdown';
    if (normalizedId.includes('katex')) return 'vendor-katex';
    if (normalizedId.includes('overlayscrollbars')) return 'vendor-overlayscrollbars';
    if (normalizedId.includes('howler')) return 'vendor-audio';
    if (normalizedId.includes('three/examples')) return 'vendor-3d-extras';
    if (normalizedId.includes('/node_modules/three/')) return 'vendor-3d-core';
    if (normalizedId.includes('@threlte')) return 'vendor-3d-extras';
    return 'vendor';
  }

  return undefined;
}

export default defineConfig({
  site,
  base,
  trailingSlash: "always",
  integrations: [
    corsMiddleware(),
    tailwind(),
    icon({
      include: {
        "fa6-brands": ["bluesky", "creative-commons", "discord", "github"],
        "fa6-regular": ["address-card"],
        "fa6-solid": ["arrow-up-right-from-square", "compress", "expand", "link"],
      },
    }),
    svelte(),
    sitemap({
      filter: (page) =>
        !page.includes('/feed') &&
        !page.includes('/rss') &&
        !page.includes('/atom') &&
        page !== '/configs/' &&
        page !== '/friends/' &&
        page !== '/feed.xml' &&
        page !== '/rss.xml' &&
        page !== '/atom.xml',
    }),
    Compress({
      CSS: false,
      HTML: {
        'html-minifier-terser': {
          collapseWhitespace: false,
          // Svelte brackets {@html} output with empty comments during SSR.
          // Keep those boundaries so hydrated islands can reclaim their DOM.
          ignoreCustomComments: [
            /^\s*$/,
            ...htmlMinifierDefaults.ignoreCustomComments,
          ],
          sortClassName: false,
        },
      },
      Image: false,
      JavaScript: false,
      JSON: false,
      SVG: false,
    }),
    mdx(),
  ],
  markdown: {
    remarkPlugins: [
      remarkMath,
      remarkReadingTime,
      remarkExcerpt,
      remarkGithubAdmonitionsToDirectives,
      remarkDirective,
      remarkSectionize,
      parseDirectiveNode,
    ],
    rehypePlugins: [
      rehypeKatex,
      rehypeSlug,
      [
        rehypeComponents,
        {
          components: {
            github: GithubCardComponent,
            note: (x, y) => AdmonitionComponent(x, y, "note"),
            tip: (x, y) => AdmonitionComponent(x, y, "tip"),
            important: (x, y) => AdmonitionComponent(x, y, "important"),
            caution: (x, y) => AdmonitionComponent(x, y, "caution"),
            warning: (x, y) => AdmonitionComponent(x, y, "warning"),
          },
        },
      ],
      [
        rehypeAutolinkHeadings,
        {
          behavior: "append",
          properties: { className: ["anchor"] },
          content: {
            type: "element",
            tagName: "span",
            properties: {
              className: ["anchor-icon"],
              "data-pagefind-ignore": true,
            },
            children: [{ type: "text", value: "#" }],
          },
        },
      ],
    ],
  },
  vite: {
    ssr: {
      noExternal: [/^@fontsource/, 'katex'],
    },
    // Pre-bundling these DOM-conditional lazy imports prevents an on-intent dev-server restart;
    // production stylesheet and runtime admission remains DOM-conditional in BaseLayout.astro.
    optimizeDeps: {
      include: [
        'overlayscrollbars',
        'photoswipe',
        'photoswipe/lightbox',
        'three',
        'three/examples/jsm/loaders/GLTFLoader.js',
      ],
    },
    server: {
      cors: {
        origin: '*',
        methods: ['GET', 'OPTIONS'],
        allowedHeaders: ['Content-Type'],
      },
    },
    build: {
      chunkSizeWarningLimit: 550,
      rollupOptions: {
        output: {
          manualChunks: manualVendorChunks,
        },
      },
    },
  },
});
