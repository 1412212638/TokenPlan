/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

interface Window {
  turnstile?: {
    render: (
      element: HTMLElement,
      options: {
        sitekey: string
        theme?: 'light' | 'dark'
        callback: (token: string) => void
        'expired-callback': () => void
        'error-callback': () => void
      },
    ) => string
    reset: (widgetId?: string) => void
  }
}

