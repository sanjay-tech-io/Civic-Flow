import { Component, type ReactNode } from 'react'
import { withTranslation, type WithTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'

// Replaces app/[locale]/error.tsx (Next's file-based error boundary convention). main.tsx uses
// plain <BrowserRouter> + <Routes> (per the brief), not the data-router API, so there's no
// `errorElement` to lean on - this is a real React error boundary (must be a class component;
// hooks can't catch render errors) wrapping <Outlet/> in LocaleLayout.
type Props = WithTranslation & { children?: ReactNode }

class RouteErrorBoundaryBase extends Component<Props, { hasError: boolean }> {
  state = { hasError: false }
  static getDerivedStateFromError() { return { hasError: true } }
  componentDidCatch(error: unknown) { console.error('Route render error:', error) }
  render() {
    if (!this.state.hasError) return this.props.children
    const { t } = this.props
    return (
      <div className="card mx-auto grid max-w-md gap-4 p-6 text-center" role="alert">
        <h1 className="font-heading text-2xl font-black">{t('error')}</h1>
        <Button onClick={() => { this.setState({ hasError: false }); window.location.reload() }}>{t('retry')}</Button>
      </div>
    )
  }
}

export default withTranslation('Common')(RouteErrorBoundaryBase)
