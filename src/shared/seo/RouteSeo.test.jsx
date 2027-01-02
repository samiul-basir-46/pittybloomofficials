import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { render, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import RouteSeo, { resolveRouteSeo, SITE_ORIGIN } from './RouteSeo'

describe('SEO metadata, canonical URLs, robots.txt & sitemap.xml', () => {
  it('resolves indexable titles, descriptions, and canonical URLs for storefront routes', () => {
    expect(resolveRouteSeo('/')).toEqual(expect.objectContaining({
      canonicalUrl: `${SITE_ORIGIN}/`,
      robots: 'index, follow',
    }))
    expect(resolveRouteSeo('/magazines/')).toEqual(expect.objectContaining({
      canonicalUrl: `${SITE_ORIGIN}/magazines`,
      robots: 'index, follow',
    }))
    expect(resolveRouteSeo('/custom-order')).toEqual(expect.objectContaining({
      canonicalUrl: `${SITE_ORIGIN}/order-form`,
      robots: 'index, follow',
    }))
    expect(resolveRouteSeo('/track-order/PB-261221-01')).toEqual(expect.objectContaining({
      canonicalUrl: `${SITE_ORIGIN}/track-order`,
      robots: 'index, follow',
    }))
  })

  it('marks admin, cart, account, payment, preview, and checkout routes as noindex', () => {
    for (const route of ['/admin', '/admin/orders', '/cart', '/account', '/advance-payment/PB-1', '/build-own-magazine', '/magazines/demo/order']) {
      expect(resolveRouteSeo(route).robots).toBe('noindex, nofollow')
    }
  })

  it('updates document head tags when RouteSeo mounts', async () => {
    render(
      <MemoryRouter initialEntries={['/frame']}>
        <RouteSeo />
      </MemoryRouter>,
    )

    await waitFor(() => {
      expect(document.title).toContain('Custom Photo Frames')
      expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(`${SITE_ORIGIN}/frame`)
      expect(document.head.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('index, follow')
      expect(document.head.querySelector('meta[property="og:url"]')?.getAttribute('content')).toBe(`${SITE_ORIGIN}/frame`)
    })
  })

  it('ships valid sitemap.xml, robots.txt, and preserves Google Search Console verification file', () => {
    const root = process.cwd()
    const sitemap = fs.readFileSync(path.join(root, 'public/sitemap.xml'), 'utf8')
    const robots = fs.readFileSync(path.join(root, 'public/robots.txt'), 'utf8')
    const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8')

    expect(sitemap).toContain(`<loc>${SITE_ORIGIN}/</loc>`)
    expect(sitemap).toContain(`<loc>${SITE_ORIGIN}/magazines</loc>`)
    expect(sitemap).toContain(`<loc>${SITE_ORIGIN}/order-form</loc>`)
    expect(sitemap).not.toContain('/admin')
    expect(sitemap).not.toContain('/build-own-magazine')

    expect(robots).toContain(`Sitemap: ${SITE_ORIGIN}/sitemap.xml`)
    expect(robots).toContain('Disallow: /admin')

    expect(indexHtml).toContain(`<link rel="canonical" href="${SITE_ORIGIN}/" />`)
    expect(indexHtml).toContain('meta\n      name="description"')
    expect(indexHtml).toContain('application/ld+json')
    expect(fs.existsSync(path.join(root, 'public/googledc04afb5b6717b3a.html'))).toBe(true)
  })
})
