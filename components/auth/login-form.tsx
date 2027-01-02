"use client"

import * as React from "react"
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  CheckCircle2Icon,
  EyeIcon,
  EyeOffIcon,
  KeyRoundIcon,
  LogInIcon,
  MailIcon,
} from "lucide-react"

import { BrandLogo } from "@/components/brand-logo"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { signIn, useSession } from "@/lib/auth-client"
import { canRoleAccessRoute, getDefaultRouteForRole } from "@/lib/rbac"

export function LoginForm() {
  const { data: session, isPending: isSessionPending } = useSession()
  const [mode, setMode] = React.useState<"signin" | "otp_request" | "otp_verify">(
    "signin"
  )
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [otp, setOtp] = React.useState("")
  const [newPassword, setNewPassword] = React.useState("")
  const [confirmPassword, setConfirmPassword] = React.useState("")
  const [showPassword, setShowPassword] = React.useState(false)
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const submitLockRef = React.useRef(false)

  const signedInSessionUser = session?.user as
    | { id?: string; role?: string }
    | undefined

  React.useEffect(() => {
    if (isSessionPending || !signedInSessionUser?.id) return
    const nextParam = new URLSearchParams(window.location.search).get("next")
    const destination =
      nextParam && canRoleAccessRoute(signedInSessionUser.role, nextParam)
        ? nextParam
        : getDefaultRouteForRole(signedInSessionUser.role)
    window.location.replace(destination)
  }, [isSessionPending, signedInSessionUser])

  if (!isSessionPending && signedInSessionUser?.id) {
    return null
  }
  const [error, setError] = React.useState<string | null>(null)
  const [notice, setNotice] = React.useState<string | null>(null)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitLockRef.current || isSubmitting) return
    setError(null)
    setNotice(null)

    const trimmedEmail = email.trim().toLowerCase()
    if (!trimmedEmail) {
      setError("Email is required.")
      return
    }

    submitLockRef.current = true
    setIsSubmitting(true)

    try {
      if (mode === "otp_request") {
        const res = await fetch("/api/auth/password-reset-otp", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: trimmedEmail }),
        })
        const data = (await res.json()) as { error?: string }
        if (!res.ok) {
          setError(data.error ?? "Could not send OTP.")
          return
        }
        setOtp("")
        setNewPassword("")
        setConfirmPassword("")
        setNotice(`6-digit OTP sent to ${trimmedEmail} (if active).`)
        setMode("otp_verify")
        return
      }

      if (mode === "otp_verify") {
        if (!/^\d{6}$/.test(otp.trim())) {
          setError("Enter the 6-digit OTP sent to your email.")
          return
        }
        if (newPassword.length < 8) {
          setError("New password must be at least 8 characters.")
          return
        }
        if (newPassword !== confirmPassword) {
          setError("Passwords do not match.")
          return
        }

        const res = await fetch("/api/auth/password-reset-otp", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: trimmedEmail,
            otp: otp.trim(),
            newPassword,
          }),
        })
        const data = (await res.json()) as { error?: string }
        if (!res.ok) {
          setError(data.error ?? "Could not reset password.")
          return
        }
        setPassword("")
        setNotice("Password updated! Sign in with your new password.")
        setMode("signin")
        return
      }

      if (!password) {
        setError("Email and password are required.")
        return
      }

      const result = await signIn.email({
        email: trimmedEmail,
        password,
      })
      if (result.error) {
        setError(result.error.message ?? "Invalid email or password.")
        return
      }

      const signedInRole = (
        result.data?.user as { role?: string } | undefined
      )?.role
      const nextParam =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("next")
          : null
      const destination =
        nextParam && canRoleAccessRoute(signedInRole, nextParam)
          ? nextParam
          : getDefaultRouteForRole(signedInRole)

      window.location.assign(destination)
      return
    } catch {
      setError("Network error while authenticating. Please try again.")
    } finally {
      submitLockRef.current = false
      setIsSubmitting(false)
    }
  }

  return (
    <Card className="w-full max-w-md motion-safe:animate-in motion-safe:fade-in-0 motion-safe:zoom-in-95 motion-safe:duration-200">
      <CardHeader className="items-center text-center">
        <div className="mb-1 flex items-center justify-center gap-2.5">
          <BrandLogo size={36} />
          <div className="text-left">
            <CardTitle className="text-base">ATL Desk</CardTitle>
            <CardDescription className="text-xs">
              ERP &amp; Field Operations Portal
            </CardDescription>
          </div>
        </div>
        <CardDescription className="pt-1 text-xs">
          {mode === "signin"
            ? "Sign in with the account credentials assigned by your administrator."
            : mode === "otp_request"
              ? "Enter your account email to receive a 6-digit OTP."
              : "Enter the 6-digit OTP from your email and set a new password."}
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {error && (
          <Alert variant="destructive">
            <AlertCircleIcon />
            <AlertTitle>
              {mode === "signin" ? "Sign In Failed" : "Reset Failed"}
            </AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {notice && (
          <Alert>
            <CheckCircle2Icon />
            <AlertTitle>OTP Notification</AlertTitle>
            <AlertDescription>{notice}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="auth-email">Email</FieldLabel>
              <Input
                id="auth-email"
                type="email"
                autoComplete="email"
                placeholder="operator@atldesk.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isSubmitting || mode === "otp_verify"}
                suppressHydrationWarning
                required
              />
            </Field>

            {mode === "signin" && (
              <Field>
                <div className="flex items-center justify-between">
                  <FieldLabel htmlFor="auth-password">Password</FieldLabel>
                  <button
                    type="button"
                    onClick={() => {
                      setMode("otp_request")
                      setError(null)
                      setNotice(null)
                    }}
                    className="cursor-pointer text-xs text-muted-foreground hover:text-foreground hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Input
                    id="auth-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="••••••••"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={isSubmitting}
                    className="pr-9"
                    suppressHydrationWarning
                    required
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute top-1/2 right-1 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? (
                      <EyeOffIcon className="size-3.5" />
                    ) : (
                      <EyeIcon className="size-3.5" />
                    )}
                  </Button>
                </div>
              </Field>
            )}

            {mode === "otp_verify" && (
              <>
                <Field>
                  <FieldLabel htmlFor="auth-otp">6-Digit OTP</FieldLabel>
                  <Input
                    id="auth-otp"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="123456"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    disabled={isSubmitting}
                    className="font-mono tracking-widest"
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="auth-new-password">
                    New Password
                  </FieldLabel>
                  <Input
                    id="auth-new-password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Minimum 8 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    disabled={isSubmitting}
                    required
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="auth-confirm-password">
                    Confirm Password
                  </FieldLabel>
                  <Input
                    id="auth-confirm-password"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Re-enter new password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={isSubmitting}
                    required
                  />
                </Field>
              </>
            )}
          </FieldGroup>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {mode === "signin" ? (
              <>
                <LogInIcon data-icon="inline-start" />
                {isSubmitting ? "Signing in..." : "Sign In"}
              </>
            ) : mode === "otp_request" ? (
              <>
                <MailIcon data-icon="inline-start" />
                {isSubmitting ? "Sending OTP..." : "Send OTP"}
              </>
            ) : (
              <>
                <KeyRoundIcon data-icon="inline-start" />
                {isSubmitting ? "Updating..." : "Verify OTP & Reset Password"}
              </>
            )}
          </Button>

          {mode !== "signin" && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => {
                setMode("signin")
                setError(null)
                setNotice(null)
              }}
            >
              <ArrowLeftIcon data-icon="inline-start" />
              Back to Sign In
            </Button>
          )}
        </form>
      </CardContent>
    </Card>
  )
}
