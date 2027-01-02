import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'

export const SITE_ORIGIN = 'https://pittybloomofficials.web.app'

const DEFAULT_SEO = {
  title: 'PittyBloom — Personalised Magazines, Photo Frames & Gifts in Bangladesh',
  description:
    'PittyBloom is a Bangladeshi personalised gift studio crafting custom photo magazines, mini pocket magazines, song books, photo frames, polaroids, photo strips, and gift cards delivered across Bangladesh.',
}

const EXACT_ROUTES = {
  '/': {
    title: DEFAULT_SEO.title,
    description: DEFAULT_SEO.description,
    canonicalPath: '/',
  },
  '/magazines': {
    title: 'Custom Photo Magazines | PittyBloom Bangladesh',
    description: 'Order personalised A4 and A5 photo magazines for birthdays, couples, anniversaries, parents, and friends. Designed from your photos and stories in Bangladesh.',
  },
  '/order-form': {
    title: 'Custom Order Form | PittyBloom',
    description: 'Place a custom gift order directly on PittyBloom — magazines, frames, polaroids, song books, photo strips, gift cards, and wish cards with nationwide delivery in Bangladesh.',
  },
  '/custom-order': {
    title: 'Custom Order Form | PittyBloom',
    description: 'Place a custom gift order directly on PittyBloom — magazines, frames, polaroids, song books, photo strips, gift cards, and wish cards with nationwide delivery in Bangladesh.',
    canonicalPath: '/order-form',
  },
  '/frame': {
    title: 'Custom Photo Frames | PittyBloom Bangladesh',
    description: 'Personalised photo frames in multiple sizes, custom designs, and border colors. Delivered across Bangladesh by PittyBloom.',
  },
  '/polaroids': {
    title: 'Custom Polaroid Prints | PittyBloom Bangladesh',
    description: 'High-quality personalised polaroid photo prints with combo offers. Made to order and delivered across Bangladesh by PittyBloom.',
  },
  '/song-books': {
    title: 'Custom Song Books | PittyBloom Bangladesh',
    description: 'Turn your favourite song lyrics and photos into a personalised printed song book keepsake. Delivered across Bangladesh by PittyBloom.',
  },
  '/song-book': {
    title: 'Custom Song Books | PittyBloom Bangladesh',
    description: 'Turn your favourite song lyrics and photos into a personalised printed song book keepsake. Delivered across Bangladesh by PittyBloom.',
    canonicalPath: '/song-books',
  },
  '/mini-magazines': {
    title: 'Mini Pocket Magazines | PittyBloom Bangladesh',
    description: 'Compact personalised mini pocket magazines filled with your favourite memories. Crafted and delivered across Bangladesh by PittyBloom.',
  },
  '/pocket-magazine': {
    title: 'Mini Pocket Magazines | PittyBloom Bangladesh',
    description: 'Compact personalised mini pocket magazines filled with your favourite memories. Crafted and delivered across Bangladesh by PittyBloom.',
    canonicalPath: '/mini-magazines',
  },
  '/photo-strip': {
    title: 'Custom Photo Strips | PittyBloom Bangladesh',
    description: 'Personalised photo booth style photo strips with custom layouts and combo pricing. Crafted by PittyBloom in Bangladesh.',
  },
  '/gift-card': {
    title: 'Personalised Gift Cards | PittyBloom Bangladesh',
    description: 'Custom letter gift cards in A4 and A3 sizes to share heartfelt words alongside your keepsake gifts. Delivered across Bangladesh.',
  },
  '/wish-card': {
    title: 'Personalised Wish Cards | PittyBloom Bangladesh',
    description: 'Custom photo wish cards crafted for birthdays, anniversaries, and special occasions in Bangladesh by PittyBloom.',
  },
  '/sticker': {
    title: 'Custom Stickers | PittyBloom Bangladesh',
    description: 'Personalised aesthetic stickers crafted to order by PittyBloom in Bangladesh.',
  },
  '/track-order': {
    title: 'Track Your Order | PittyBloom',
    description: 'Check live order preparation, courier dispatch, and delivery status for your PittyBloom order using your Order ID.',
  },
  '/track': {
    title: 'Track Your Order | PittyBloom',
    description: 'Check live order preparation, courier dispatch, and delivery status for your PittyBloom order using your Order ID.',
    canonicalPath: '/track-order',
  },
  '/faq': {
    title: 'Frequently Asked Questions | PittyBloom',
    description: 'Answers about ordering custom magazines, frames, delivery times, advance payments, and photo privacy at PittyBloom Bangladesh.',
  },
}

const NOINDEX_PREFIXES = [
  '/admin',
  '/cart',
  '/account',
  '/advance-payment',
  '/submit-payment',
  '/build-own-magazine',
]

function normalizePath(pathname = '/') {
  const clean = String(pathname || '/').split('?')[0].split('#')[0] || '/'
  if (clean === '/') return '/'
  return clean.replace(/\/+$/, '')
}

export function resolveRouteSeo(pathname = '/') {
  const normalized = normalizePath(pathname)
  const isNoindex =
    NOINDEX_PREFIXES.some((prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`))
    || /\/order$/i.test(normalized)
    || /\/details$/i.test(normalized)

  if (EXACT_ROUTES[normalized]) {
    const entry = EXACT_ROUTES[normalized]
    const canonicalPath = entry.canonicalPath ?? normalized
    return {
      title: entry.title,
      description: entry.description,
      canonicalUrl: `${SITE_ORIGIN}${canonicalPath}`,
      robots: isNoindex ? 'noindex, nofollow' : 'index, follow',
    }
  }

  let title = DEFAULT_SEO.title
  let description = DEFAULT_SEO.description
  let canonicalPath = normalized

  if (normalized.startsWith('/magazines/')) {
    title = 'Custom Photo Magazine | PittyBloom Bangladesh'
    description = 'Personalise this custom photo magazine with your own pictures, captions, and story. Printed and delivered across Bangladesh by PittyBloom.'
  } else if (normalized.startsWith('/frame/')) {
    title = 'Custom Photo Frame | PittyBloom Bangladesh'
    description = 'Personalise this photo frame with your chosen design, border color, and photos. Crafted by PittyBloom in Bangladesh.'
  } else if (normalized.startsWith('/song-books/')) {
    title = 'Custom Song Book | PittyBloom Bangladesh'
    description = 'Personalise this custom song book with your song lyrics and favourite photos. Crafted by PittyBloom in Bangladesh.'
  } else if (normalized.startsWith('/mini-magazines/')) {
    title = 'Mini Pocket Magazine | PittyBloom Bangladesh'
    description = 'Personalise this compact mini pocket magazine with your favourite photos. Delivered across Bangladesh by PittyBloom.'
  } else if (normalized.startsWith('/polaroids/')) {
    title = 'Custom Polaroid Prints | PittyBloom Bangladesh'
    description = 'Order custom polaroid photo prints crafted to order by PittyBloom in Bangladesh.'
  } else if (normalized.startsWith('/policies/')) {
    title = 'Store Policies | PittyBloom'
    description = 'Terms, privacy, refund, and shipping policies for PittyBloom personalised gift orders in Bangladesh.'
  } else if (normalized.startsWith('/track-order/')) {
    title = 'Track Your Order | PittyBloom'
    description = 'Track live order status and courier delivery progress for your PittyBloom order.'
    canonicalPath = '/track-order'
  } else if (normalized === '/build-own-magazine') {
    title = 'Build Your Own Magazine | PittyBloom'
    description = 'Design and customize your own photo magazine page by page at PittyBloom.'
  } else if (normalized.startsWith('/admin')) {
    title = 'Admin Dashboard | PittyBloom'
    description = 'PittyBloom admin dashboard.'
  }

  return {
    title,
    description,
    canonicalUrl: `${SITE_ORIGIN}${canonicalPath}`,
    robots: isNoindex ? 'noindex, nofollow' : 'index, follow',
  }
}

function upsertMeta(selector, attrs, content) {
  let tag = document.head.querySelector(selector)
  if (!tag) {
    tag = document.createElement('meta')
    Object.entries(attrs).forEach(([key, value]) => tag.setAttribute(key, value))
    document.head.appendChild(tag)
  }
  tag.setAttribute('content', content)
}

function upsertCanonical(href) {
  let link = document.head.querySelector('link[rel="canonical"]')
  if (!link) {
    link = document.createElement('link')
    link.setAttribute('rel', 'canonical')
    document.head.appendChild(link)
  }
  link.setAttribute('href', href)
}

export default function RouteSeo() {
  const { pathname } = useLocation()

  useEffect(() => {
    const seo = resolveRouteSeo(pathname)
    document.title = seo.title
    upsertMeta('meta[name="description"]', { name: 'description' }, seo.description)
    upsertMeta('meta[name="robots"]', { name: 'robots' }, seo.robots)
    upsertMeta('meta[property="og:title"]', { property: 'og:title' }, seo.title)
    upsertMeta('meta[property="og:description"]', { property: 'og:description' }, seo.description)
    upsertMeta('meta[property="og:url"]', { property: 'og:url' }, seo.canonicalUrl)
    upsertMeta('meta[name="twitter:title"]', { name: 'twitter:title' }, seo.title)
    upsertMeta('meta[name="twitter:description"]', { name: 'twitter:description' }, seo.description)
    upsertCanonical(seo.canonicalUrl)
  }, [pathname])

  return null
}
