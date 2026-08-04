import { useEffect, useRef } from 'preact/hooks'

interface TurnstileWidgetProps {
  siteKey: string
  onToken: (token: string) => void
}

const SCRIPT_ID = 'tokenplan-turnstile-script'

export function TurnstileWidget({
  siteKey,
  onToken,
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const widgetIdRef = useRef<string>()

  useEffect(() => {
    let cancelled = false

    const render = () => {
      if (
        cancelled ||
        !containerRef.current ||
        !window.turnstile ||
        widgetIdRef.current
      ) {
        return
      }
      widgetIdRef.current = window.turnstile.render(containerRef.current, {
        sitekey: siteKey,
        theme: 'light',
        callback: onToken,
        'expired-callback': () => onToken(''),
        'error-callback': () => onToken(''),
      })
    }

    const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement
    if (window.turnstile) {
      render()
    } else if (existing) {
      existing.addEventListener('load', render)
    } else {
      const script = document.createElement('script')
      script.id = SCRIPT_ID
      script.src =
        'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
      script.async = true
      script.defer = true
      script.addEventListener('load', render)
      document.head.appendChild(script)
    }

    return () => {
      cancelled = true
      existing?.removeEventListener('load', render)
    }
  }, [onToken, siteKey])

  return <div ref={containerRef} className="turnstile-slot" />
}

