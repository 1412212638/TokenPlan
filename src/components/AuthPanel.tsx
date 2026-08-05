import { useCallback, useEffect, useState } from 'preact/hooks'
import { ArrowRight, KeyRound, LoaderCircle, Mail } from 'lucide-preact'
import {
  beginPasskeyLogin,
  finishPasskeyLogin,
  loginUser,
  registerUser,
  sendEmailCode,
  verifyTwoFactor,
} from '../api'
import {
  buildAssertionResult,
  isPasskeySupported,
  prepareCredentialRequestOptions,
} from '../lib/passkey'
import type { AuthMode, SystemStatus, User } from '../types'
import { TurnstileWidget } from './TurnstileWidget'

interface AuthPanelProps {
  status: SystemStatus | null
  onAuthenticated: (user?: User) => Promise<void>
  onNotice: (message: string, tone?: 'success' | 'error') => void
}

export function AuthPanel({
  status,
  onAuthenticated,
  onNotice,
}: AuthPanelProps) {
  const [mode, setMode] = useState<AuthMode>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [email, setEmail] = useState('')
  const [verificationCode, setVerificationCode] = useState('')
  const [twoFactorCode, setTwoFactorCode] = useState('')
  const [turnstileToken, setTurnstileToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [passkeyBusy, setPasskeyBusy] = useState(false)
  const [passkeySupported, setPasskeySupported] = useState(false)
  const [sendingCode, setSendingCode] = useState(false)

  const requiresEmail = status?.email_verification === true
  const requiresTurnstile = status?.turnstile_check === true
  const registerDisabled = status?.register_enabled === false
  const turnstileSiteKey = status?.turnstile_site_key || ''
  const passkeyEnabled = status?.passkey_login === true

  useEffect(() => {
    if (!passkeyEnabled) return
    isPasskeySupported()
      .then(setPasskeySupported)
      .catch(() => setPasskeySupported(false))
  }, [passkeyEnabled])

  const handleTurnstile = useCallback((token: string) => {
    setTurnstileToken(token)
  }, [])

  const handleSendCode = async () => {
    if (!email) {
      onNotice('请先填写邮箱地址。', 'error')
      return
    }
    if (requiresTurnstile && !turnstileToken) {
      onNotice('请先完成人机验证。', 'error')
      return
    }
    setSendingCode(true)
    try {
      await sendEmailCode(email, turnstileToken)
      onNotice('验证码已发送，请检查邮箱。', 'success')
    } catch (error) {
      onNotice(getErrorMessage(error), 'error')
    } finally {
      setSendingCode(false)
    }
  }

  const handleSubmit = async (event: Event) => {
    event.preventDefault()
    if (requiresTurnstile && mode !== 'two-factor' && !turnstileToken) {
      onNotice('请先完成人机验证。', 'error')
      return
    }

    setBusy(true)
    try {
      if (mode === 'register') {
        await registerUser({
          username,
          password,
          ...(requiresEmail
            ? { email, verification_code: verificationCode }
            : {}),
          turnstile: turnstileToken,
        })
        setMode('login')
        setTurnstileToken('')
        onNotice('注册完成，请登录继续。', 'success')
        return
      }

      if (mode === 'two-factor') {
        const user = await verifyTwoFactor(twoFactorCode.replaceAll('-', ''))
        await onAuthenticated(user)
        onNotice('登录成功。', 'success')
        return
      }

      const login = await loginUser({
        username,
        password,
        turnstile: turnstileToken,
      })
      if (login.require_2fa) {
        setMode('two-factor')
        onNotice('请输入两步验证码。')
        return
      }
      await onAuthenticated()
      onNotice('登录成功。', 'success')
    } catch (error) {
      onNotice(getErrorMessage(error), 'error')
    } finally {
      setBusy(false)
    }
  }

  const handlePasskeyLogin = async () => {
    if (!passkeySupported) {
      onNotice('当前设备或浏览器不支持 Passkey。', 'error')
      return
    }

    setPasskeyBusy(true)
    try {
      const begin = await beginPasskeyLogin()
      const options = prepareCredentialRequestOptions(begin)
      const credential = (await navigator.credentials.get({
        publicKey: options,
      })) as PublicKeyCredential | null
      const assertion = buildAssertionResult(credential)
      if (!assertion) throw new Error('Passkey 登录已取消。')
      const user = await finishPasskeyLogin(assertion)
      await onAuthenticated(user)
      onNotice('Passkey 登录成功。', 'success')
    } catch (error) {
      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        onNotice('Passkey 登录已取消或超时。', 'error')
      } else {
        onNotice(getErrorMessage(error), 'error')
      }
    } finally {
      setPasskeyBusy(false)
    }
  }

  return (
    <section className="task-panel auth-panel" aria-labelledby="auth-title">
      <div className="panel-kicker">
        <span>{mode === 'register' ? 'NEW ACCOUNT' : mode === 'two-factor' ? 'SECURE ACCESS' : 'WELCOME BACK'}</span>
        <span>TOKENPLAN</span>
      </div>

      <div className="panel-heading">
        <div>
          <h2 id="auth-title">
            {mode === 'register'
              ? '创建账户'
              : mode === 'two-factor'
                ? '两步验证'
                : '登录账户'}
          </h2>
          <p>
            {mode === 'register'
              ? '账户创建完成后，继续登录并充值。'
              : mode === 'two-factor'
                ? '输入验证器中的六位代码或备用码。'
                : '使用 OmniRouters 账户继续。'}
          </p>
        </div>
        {mode !== 'two-factor' && (
          <div className="segmented" aria-label="账户操作">
            <button
              type="button"
              className={mode === 'login' ? 'is-selected' : ''}
              onClick={() => setMode('login')}
            >
              登录
            </button>
            <button
              type="button"
              className={mode === 'register' ? 'is-selected' : ''}
              onClick={() => setMode('register')}
              disabled={registerDisabled}
            >
              注册
            </button>
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="form-grid">
        {mode === 'two-factor' ? (
          <label className="field field-wide">
            <span>验证码</span>
            <div className="input-with-icon">
              <KeyRound size={18} aria-hidden="true" />
              <input
                value={twoFactorCode}
                onInput={(event) =>
                  setTwoFactorCode(event.currentTarget.value)
                }
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="000000"
                required
              />
            </div>
          </label>
        ) : (
          <>
            <label className="field">
              <span>用户名</span>
              <input
                value={username}
                onInput={(event) => setUsername(event.currentTarget.value)}
                autoComplete="username"
                placeholder="yourname"
                required
              />
            </label>
            <label className="field">
              <span>密码</span>
              <input
                type="password"
                value={password}
                onInput={(event) => setPassword(event.currentTarget.value)}
                autoComplete={
                  mode === 'register' ? 'new-password' : 'current-password'
                }
                placeholder="••••••••"
                minLength={8}
                required
              />
            </label>
            {mode === 'register' && requiresEmail && (
              <>
                <label className="field">
                  <span>邮箱</span>
                  <div className="input-with-icon">
                    <Mail size={18} aria-hidden="true" />
                    <input
                      type="email"
                      value={email}
                      onInput={(event) => setEmail(event.currentTarget.value)}
                      autoComplete="email"
                      placeholder="name@example.com"
                      required
                    />
                  </div>
                </label>
                <label className="field">
                  <span>邮箱验证码</span>
                  <div className="inline-input">
                    <input
                      value={verificationCode}
                      onInput={(event) =>
                        setVerificationCode(event.currentTarget.value)
                      }
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      placeholder="000000"
                      required
                    />
                    <button
                      type="button"
                      className="text-button"
                      onClick={handleSendCode}
                      disabled={sendingCode}
                    >
                      {sendingCode ? '发送中' : '发送'}
                    </button>
                  </div>
                </label>
              </>
            )}
          </>
        )}

        {mode !== 'two-factor' &&
          requiresTurnstile &&
          turnstileSiteKey && (
            <div className="field-wide">
              <TurnstileWidget
                siteKey={turnstileSiteKey}
                onToken={handleTurnstile}
              />
            </div>
          )}

        <div className="form-submit field-wide">
          {mode === 'two-factor' && (
            <button
              type="button"
              className="secondary-button"
              onClick={() => setMode('login')}
            >
              返回登录
            </button>
          )}
          <button type="submit" className="primary-button" disabled={busy}>
            {busy ? (
              <LoaderCircle className="spin" size={18} aria-hidden="true" />
            ) : (
              <ArrowRight size={18} aria-hidden="true" />
            )}
            {mode === 'register'
              ? '创建账户'
              : mode === 'two-factor'
                ? '验证并登录'
                : '登录并继续'}
          </button>
        </div>
      </form>

      {mode === 'login' && passkeyEnabled && (
        <div className="auth-passkey">
          <button
            type="button"
            className="secondary-button auth-passkey-button"
            onClick={() => void handlePasskeyLogin()}
            disabled={passkeyBusy || !passkeySupported}
          >
            {passkeyBusy ? (
              <LoaderCircle className="spin" size={18} aria-hidden="true" />
            ) : (
              <KeyRound size={18} aria-hidden="true" />
            )}
            {passkeyBusy ? '验证中' : '使用 Passkey 登录'}
          </button>
          {!passkeySupported && (
            <p>当前设备未检测到可用的 Passkey。</p>
          )}
        </div>
      )}
    </section>
  )
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '操作失败，请稍后重试。'
}
