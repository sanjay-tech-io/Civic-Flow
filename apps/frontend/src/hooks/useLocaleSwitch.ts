import { useLocation, useNavigate, useParams } from 'react-router-dom'
import i18n from '@/i18n'

// Replaces next-intl's `useRouter().replace(pathname, { locale })` - that API swapped the
// locale segment of the current path while keeping the rest, with no direct React Router
// equivalent, so it's reimplemented explicitly here (only consumer: Navbar's language switcher).
export function useLocaleSwitch() {
  const { locale } = useParams<{ locale: string }>()
  const location = useLocation()
  const navigate = useNavigate()

  return function switchLocale(nextLocale: 'en' | 'ta') {
    const rest = locale ? location.pathname.slice(`/${locale}`.length) : location.pathname
    i18n.changeLanguage(nextLocale)
    navigate(`/${nextLocale}${rest}${location.search}`)
  }
}
