import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'
import {
  aboutSchema,
  postsSchema,
  quizSchema,
  specSchema,
  teamSchema,
} from './schemas/content'

const legacyProductCategorySchema = z.enum([
  'equipment',
  'consumables',
  'publications',
  'companions',
  'relics',
])

const productListingStyleSchema = z.enum(['legacy', 'showcase'])

const mediaAssetSchema = z.object({
  id: z.string().optional(),
  type: z.enum(['image', 'video', 'youtube', 'model3d', 'iframe', 'scene']),
  src: z.string().optional(),
  videoId: z.string().optional(),
  poster: z.string().optional(),
  thumbnail: z.string().optional(),
  thumbnailSources: z
    .array(
      z.object({
        src: z.string(),
        width: z.number().int().positive(),
      }),
    )
    .optional(),
  alt: z.string().optional(),
  caption: z.string().optional(),
  lowPolyFallback: z.string().optional(),
  autoplay: z.boolean().optional(),
  cameraPreset: z.string().optional(),
  sceneId: z.string().optional(),
})

const productLinkAccentSchema = z.enum(['signal', 'creepy'])

const productQuestionSchema = z.object({
  question: z.string(),
  answer: z.string(),
  linkLabel: z.string().optional(),
  linkHref: z.string().optional(),
  linkAccent: productLinkAccentSchema.optional(),
})

const productReviewSchema = z.object({
  author: z.string(),
  rating: z.number().optional(),
  date: z.string().optional(),
  comment: z.string(),
  authorHref: z.string().optional(),
  linkLabel: z.string().optional(),
  linkHref: z.string().optional(),
  flags: z.array(z.string()).optional(),
  verified: z.boolean().optional(),
})

const productDataPointSchema = z.object({
  label: z.string(),
  value: z.string(),
})

const ambientAudioSchema = z.object({
  id: z.string().optional(),
  src: z.string(),
  label: z.string(),
  loop: z.boolean().optional(),
  volume: z.number().min(0).max(1).optional(),
  html5: z.boolean().optional(),
})
const ambientAudioConfigSchema = z.union([
  ambientAudioSchema,
  z.array(ambientAudioSchema).min(1),
])

const productActionLinkSchema = z.object({
  label: z.string(),
  href: z.string(),
  variant: z.enum(['default', 'mutation']).optional().default('default'),
  row: z.enum(['primary', 'secondary']).optional().default('primary'),
})

const productStockRegistrySchema = z.object({
  registryId: z.string().optional(),
  registryHref: z.string().optional(),
  adoptionHref: z.string().optional(),
  unitsAvailable: z.number().int().nonnegative().nullable().optional(),
  unitsSold: z.number().int().nonnegative().nullable().optional(),
})

const productFeaturedCommerceSchema = z.object({
  showPrimaryAction: z.boolean().optional().default(true),
  showStockRegistrySummary: z.boolean().optional().default(true),
})

const snuggaloidRegistryCollection = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/snuggaloids' }),
  schema: z.object({
    name: z.string(),
    unitId: z.string(),
    adoptionStatus: z
      .enum(['preview', 'available', 'reserved', 'adopted', 'not_available'])
      .optional()
      .default('preview'),
    image: z.string().optional(),
    price: z.number().optional(),
    sku: z.string().optional(),
    gallery: z.array(mediaAssetSchema).optional().default([]),
    temperament: z.string().optional(),
    size: z.string().optional(),
    exterior: z.string().optional(),
    traits: z.array(z.string()).optional().default([]),
    registryNote: z.string().optional(),
    adoptionNote: z.string().optional(),
    warnings: z.array(z.string()).optional().default([]),
    easterEgg: z.boolean().optional().default(false),
    draft: z.boolean().optional().default(false),
  }),
})

const quirkSchema = z.object({
  name: z.string(),
  params: z.record(z.string(), z.unknown()).optional(),
})

const productFieldSchema = z.object({
  type: z.enum([
    'text',
    'price',
    'availability',
    'rating',
    'button',
    'link',
    'meta',
  ]),
  label: z.string().optional(),
  value: z.unknown(),
  quirks: z.array(z.string()).optional(),
})

const panelConfigSchema = z.object({
  id: z.string(),
  type: z
    .enum(['reviews', 'specifications', 'policies', 'related', 'custom'])
    .optional()
    .default('custom'),
  label: z.string().optional(),
  title: z.string().optional(),
})

const timelineFrontmatterSchema = {
  timelineYear: z.number().optional(),
  timelineEra: z.string().optional(),
  timelineLocation: z.string().optional(),
  isKeyEvent: z.boolean().optional(),
  showInTimeline: z.boolean().optional(),
}

const megamealPostsSchema = postsSchema.extend({
  oneColumn: z.boolean().optional().default(true),
  googleDoc: z
    .object({
      documentId: z.string().regex(/^[A-Za-z0-9_-]{20,}$/),
      style: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
      presentation: z
        .enum([
          'origin',
          'primer',
          'archive',
          'network',
          'laboratory',
          'strategic',
          'field-notes',
          'incident',
          'temporal',
          'corporate',
          'fragment',
          'causal',
          'terminal',
        ])
        .optional(),
      media: z
        .array(
          z.object({
            afterHeadingId: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
            src: z.string().regex(/^\/[^\s]+$/),
            alt: z.string().min(1),
            layout: z
              .enum(['wide', 'bleed', 'aside-start', 'aside-end'])
              .optional(),
          }),
        )
        .optional()
        .default([]),
    })
    .optional(),
  bannerType: z
    .enum([
      'none',
      'standard',
      'image',
      'video',
      'timeline',
      'cookbook',
      'archive',
      'reader',
    ])
    .optional(),
})

const merkinMediaSchema = mediaAssetSchema.extend({
  type: z.enum(['image', 'video']),
  src: z.string(),
  alt: z.string(),
})

// Define the 'posts' collection
const postsCollection = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/posts' }),
  schema: megamealPostsSchema,
})

const videosCollection = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/videos' }),
  schema: z.object({
    title: z.string(),
    published: z.date(),
    description: z.string(),
    videoId: z.string(),
    channelName: z.string().optional(),
    image: z.string().optional(),
    tags: z.array(z.string()).optional().default([]),
    category: z.string().optional().default('Video'),
    draft: z.boolean().optional().default(false),
    ...timelineFrontmatterSchema,
    related: z
      .array(
        z.object({
          title: z.string(),
          href: z.string(),
          eyebrow: z.string().optional(),
          image: z.string().optional(),
        }),
      )
      .optional()
      .default([]),
  }),
})

const cookbookCollection = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/cookbook' }),
  schema: z.object({
    title: z.string(),
    published: z.date(),
    description: z.string(),
    image: z.string().optional(),
    tags: z.array(z.string()).optional().default([]),
    category: z.string().optional().default('Cookbook'),
    section: z.string().optional().default('Archive'),
    page: z.number().optional(),
    kind: z.enum(['index', 'recipe', 'essay']).optional().default('recipe'),
    authorName: z.string().optional(),
    authorBio: z.string().optional(),
    prepTime: z.string().optional(),
    cookTime: z.string().optional(),
    totalTime: z.string().optional(),
    servings: z.string().optional(),
    difficulty: z.string().optional(),
    era: z.string().optional(),
    location: z.string().optional(),
    downloadable: z.boolean().optional().default(false),
    draft: z.boolean().optional().default(false),
    ...timelineFrontmatterSchema,
    related: z.array(z.string()).optional().default([]),
  }),
})

const readerCollection = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/reader' }),
  schema: postsSchema,
})

const merkinCollection = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/merkin' }),
  schema: z.object({
    title: z.string(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    description: z.string().optional(),
    caption: z.string(),
    media: merkinMediaSchema,
    draft: z.boolean().optional().default(false),
  }),
})

// Rest of collections remain unchanged
const specCollection = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/spec' }),
  schema: specSchema,
})

const teamCollection = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/team' }),
  schema: teamSchema,
})

// Define the 'about' collection for dynamic author pages
const aboutCollection = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/about' }),
  schema: aboutSchema,
})

// Define the 'products' collection
const productsCollection = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/products' }),
  schema: z.object({
    name: z.string(), // The name of the product
    tagline: z.string(), // The sinister tagline for the product
    slug: z.string().optional(),
    brand: z.string().optional(),
    description: z.string().optional(), // A more detailed description, optional
    price: z.number().optional(), // The price of the product, optional
    sku: z.string().optional(), // A unique stock keeping unit, optional
    stockRegistry: productStockRegistrySchema.optional(),
    draft: z.boolean().optional().default(false),
    ...timelineFrontmatterSchema,
    oneColumn: z.boolean().optional().default(false),
    // Availability status — drives badge and CTA behavior
    availability: z
      .enum([
        'available', // purchasable now
        'coming_soon', // real product, not yet live
        'out_of_stock', // real product, temporarily unavailable
        'not_in_your_area', // satirical: exists, just not near you
        'not_in_your_timeline', // satirical: exists in another timeline
        'artifact_only', // lore exhibit, never for sale
      ])
      .optional()
      .default('coming_soon'),
    // CTA behavior: 'cart' = add to cart, 'external' = Stripe link, 'none' = no purchase action
    ctaMode: z.enum(['cart', 'external', 'none']).optional().default('none'),
    // Stripe Payment Link URL — populated once product is live on Stripe
    stripePaymentLink: z.string().optional(),
    // Product category for store filter chips
    category: legacyProductCategorySchema.optional(),
    categories: z.array(z.string()).optional(),
    // Whether to feature this product in a hero/spotlight slot
    featured: z.boolean().optional().default(false),
    listingStyle: productListingStyleSchema.optional().default('legacy'),
    listingLabel: z.string().optional(),
    // Product format
    format: z
      .enum(['physical', 'digital', 'lore_only'])
      .optional()
      .default('physical'),
    // Separate reality-layer description shown below the fiction copy
    realDescription: z.string().optional(),
    alternateAction: productActionLinkSchema.optional(),
    alternateActions: z.array(productActionLinkSchema).optional(),
    featuredCommerce: productFeaturedCommerceSchema.optional(),
    // Shipping note shown on available/coming_soon products
    shippingNote: z.string().optional(),
    // Optional badge text override (defaults to availability label)
    badge: z.string().optional(),
    rating: z.number().optional(),
    // Optional product-owned ambience track. StoreLayout exposes this to the
    // client audio manager before route-level fallback tracks are considered.
    ambientAudio: ambientAudioConfigSchema.optional(),
    // Unified media array — replaces image + additionalImages
    // Supports mixed types: image, local webm video, YouTube embed
    media: z.array(mediaAssetSchema).optional(),
    // Keep for backwards compat — prefer media[] for new products
    image: z.string().optional(),
    additionalImages: z.array(z.string()).optional(),
    specifications: z
      .array(z.object({ label: z.string(), value: z.string() }))
      .optional(),
    ingredients: z.array(z.string()).optional(),
    nutritionFacts: z.array(productDataPointSchema).optional(),
    assurances: z.array(productDataPointSchema).optional(),
    qanda: z.array(productQuestionSchema).optional(),
    preWrittenReviews: z.array(productReviewSchema).optional(),
    sheet: z.array(productFieldSchema).optional(),
    panels: z.array(panelConfigSchema).optional(),
    reviews: z.array(z.string()).optional(),
    quirks: z.array(quirkSchema).optional(),
    relatedProducts: z.array(z.string()).optional(),
    sceneWeight: z.number().positive().optional(),
    eligiblePages: z.array(z.string()).optional(),
    minIntervalDays: z.number().int().nonnegative().optional(),
  }),
})

const reviewsCollection = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/reviews' }),
  schema: z.object({
    author: z.string(),
    authorLink: z.string().optional(),
    rating: z.number().min(0).max(5),
    date: z.string(),
    attachments: z.array(mediaAssetSchema).optional(),
    verified: z.boolean().optional().default(false),
    flags: z.array(z.string()).optional(),
    linksTo: z.array(z.string()).optional(),
    draft: z.boolean().optional().default(false),
  }),
})

const quizzesCollection = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/quizzes' }),
  schema: quizSchema,
})

// Export the collections
export const collections = {
  posts: postsCollection,
  videos: videosCollection,
  cookbook: cookbookCollection,
  reader: readerCollection,
  merkin: merkinCollection,
  spec: specCollection,
  team: teamCollection,
  about: aboutCollection, // NEW: About collection for dynamic author pages
  products: productsCollection,
  snuggaloids: snuggaloidRegistryCollection,
  reviews: reviewsCollection,
  quizzes: quizzesCollection,
}
