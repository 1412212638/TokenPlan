type BufferLike = {
  from(input: string, encoding: string): { toString(encoding: string): string }
}

function base64UrlToArrayBuffer(value?: string | null): ArrayBuffer {
  if (!value) return new ArrayBuffer(0)

  const padded = `${value}${'='.repeat((4 - (value.length % 4)) % 4)}`
  const base64 = padded.replace(/-/g, '+').replace(/_/g, '/')
  const globalRef = globalThis as typeof globalThis & { Buffer?: BufferLike }
  const decode = typeof globalRef.atob === 'function'
    ? globalRef.atob.bind(globalRef)
    : (input: string) => {
        if (!globalRef.Buffer) throw new Error('当前环境不支持 Passkey。')
        return globalRef.Buffer.from(input, 'base64').toString('binary')
      }
  const binary = decode(base64)
  const buffer = new ArrayBuffer(binary.length)
  const bytes = new Uint8Array(buffer)
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index)
  }
  return buffer
}

function arrayBufferToBase64Url(buffer?: ArrayBuffer | ArrayBufferLike | null): string {
  if (!buffer) return ''
  const globalRef = globalThis as typeof globalThis & { Buffer?: BufferLike }
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  const encode = typeof globalRef.btoa === 'function'
    ? globalRef.btoa.bind(globalRef)
    : (input: string) => {
        if (!globalRef.Buffer) throw new Error('当前环境不支持 Passkey。')
        return globalRef.Buffer.from(input, 'binary').toString('base64')
      }
  return encode(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

export function prepareCredentialRequestOptions(payload: unknown): PublicKeyCredentialRequestOptions {
  const source = payload as Record<string, any> | null
  const options = source?.options ?? source?.publicKey ?? source?.PublicKey ?? source?.response ?? source?.Response
  if (!options) throw new Error('无法解析 Passkey 登录配置。')

  const publicKey: PublicKeyCredentialRequestOptions & Record<string, any> = {
    ...options,
    challenge: base64UrlToArrayBuffer(options.challenge),
  }
  if (Array.isArray(options.allowCredentials)) {
    publicKey.allowCredentials = options.allowCredentials.map((item: Record<string, unknown>) => ({
      ...item,
      id: base64UrlToArrayBuffer(String(item.id || '')),
    }))
  }
  return publicKey
}

export function buildAssertionResult(credential: PublicKeyCredential | null): Record<string, unknown> | null {
  if (!credential) return null
  const response = credential.response as AuthenticatorAssertionResponse
  return {
    id: credential.id,
    rawId: arrayBufferToBase64Url(credential.rawId),
    type: credential.type,
    authenticatorAttachment: credential.authenticatorAttachment,
    response: {
      authenticatorData: arrayBufferToBase64Url(response.authenticatorData),
      clientDataJSON: arrayBufferToBase64Url(response.clientDataJSON),
      signature: arrayBufferToBase64Url(response.signature),
      userHandle: response.userHandle ? arrayBufferToBase64Url(response.userHandle) : null,
    },
    clientExtensionResults: credential.getClientExtensionResults?.() ?? {},
  }
}

export async function isPasskeySupported(): Promise<boolean> {
  if (typeof window === 'undefined' || !navigator.credentials || !window.PublicKeyCredential) {
    return false
  }
  const credentialApi = window.PublicKeyCredential
  if (typeof credentialApi.isUserVerifyingPlatformAuthenticatorAvailable === 'function') {
    try {
      return await credentialApi.isUserVerifyingPlatformAuthenticatorAvailable()
    } catch {
      return false
    }
  }
  return true
}
