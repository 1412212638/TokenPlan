import { ArrowUpRight } from 'lucide-preact'
import { BrandLogo } from './BrandLogo'

export type PublicSection = 'guides' | 'features' | 'workflow'

export function PublicHeader({
  active,
  authenticated,
  onHome,
  onGuides,
  onFeatures,
  onWorkflow,
  onConsole,
}: {
  active?: PublicSection
  authenticated: boolean
  onHome: () => void
  onGuides: () => void
  onFeatures: () => void
  onWorkflow: () => void
  onConsole: () => void
}) {
  return (
    <header className="site-header public-header product-header">
      <button className="brand-lockup brand-button" type="button" onClick={onHome}>
        <BrandLogo />
        <span className="public-brand-copy"><strong>OmniRouters-TokenPlan</strong></span>
      </button>
      <nav className="site-nav landing-nav" aria-label="公共导航">
        <button className={active === 'guides' ? 'is-active' : ''} type="button" onClick={onGuides}>接入教程</button>
        <button className={active === 'features' ? 'is-active' : ''} type="button" onClick={onFeatures}>产品特点</button>
        <button className={active === 'workflow' ? 'is-active' : ''} type="button" onClick={onWorkflow}>使用流程</button>
      </nav>
      <button className="header-action header-button" type="button" onClick={onConsole}>
        <span>{authenticated ? '进入控制台' : '登录 / 注册'}</span>
        <ArrowUpRight size={15} aria-hidden="true" />
      </button>
    </header>
  )
}
