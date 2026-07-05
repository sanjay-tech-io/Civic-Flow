import { forwardRef } from 'react'
import { Link, useParams, type LinkProps } from 'react-router-dom'
import { SUPPORTED_LOCALES, DEFAULT_LOCALE } from '@/i18n'

// Drop-in replacement for next-intl's locale-aware `Link` (previously `@/i18n/routing`'s
// `Link`) - prefixes a plain "/report"-style href with the current :locale segment, same as
// every call site in this codebase already assumes. Falls back to the default locale when
// rendered outside a /:locale route (e.g. the top-level catch-all NotFound), so it's always
// safe to use regardless of where it's mounted.
const LocaleLink = forwardRef<HTMLAnchorElement, LinkProps>(({ to, ...props }, ref) => {
  const { locale } = useParams<{ locale: string }>()
  const effectiveLocale = locale && (SUPPORTED_LOCALES as readonly string[]).includes(locale) ? locale : DEFAULT_LOCALE
  const prefixedTo = typeof to === 'string' && !/^https?:\/\//.test(to) ? `/${effectiveLocale}${to.startsWith('/') ? to : `/${to}`}` : to
  return <Link ref={ref} to={prefixedTo} {...props} />
})
LocaleLink.displayName = 'LocaleLink'

export default LocaleLink
