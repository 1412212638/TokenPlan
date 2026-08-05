export function BrandLogo({ className = '' }: { className?: string }) {
  return (
    <span className={`brand-logo ${className}`.trim()} aria-hidden="true">
      <img src="/omnirouters-logo.png" alt="" />
    </span>
  )
}
