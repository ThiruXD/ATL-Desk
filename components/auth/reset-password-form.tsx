"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  EyeIcon,
  EyeOffIcon,
  KeyRoundIcon,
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

export function ResetPasswordForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const initialEmail = searchParams.get("email") ?? ""

  const [email, setEmail] = React.useState(initialEmail)
  const [otp, setOtp] = React.useState("")
  const [newPassword, setNewPassword] = React.useState("")
  const [confirmPassword, setConfirmPassword] = React.useState("")
  const [showPassword, setShowPassword] = React.useState(false)
  const [otpSent, setOtpSent] = React.useState(Boolean(initialEmail))
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const submitLockRef = React.useRef(false)
  const [error, setError] = React.useState<string | null>(null)
  const [success, setSuccess] = React.useState(false)

  async function handleSendOtp() {
    const trimmedEmail = email.trim().toLowerCase()
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Enter a valid email address.")
      return
    }
    setError(null)
    setIsSubmitting(true)
    try {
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
      setOtpSent(true)
    } catch {
      setError("Network error while sending OTP.")
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitLockRef.current || isSubmitting) return
    setError(null)

    const trimmedEmail = email.trim().toLowerCase()
    if (!trimmedEmail || !/^\d{6}$/.test(otp.trim())) {
      setError("Enter your email and the 6-digit OTP.")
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

    submitLockRef.current = true
    setIsSubmitting(true)
    try {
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
      setSuccess(true)
      setTimeout(() => {
        router.push("/login")
      }, 1500)
    } catch {
      setError("Network error while resetting password.")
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
            <CardTitle className="text-base">Reset Password (OTP)</CardTitle>
            <CardDescription className="text-xs">
              ATL Desk Account Security
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {error && (
          <Alert variant="destructive">
            <AlertCircleIcon />
            <AlertTitle>Reset Failed</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {success ? (
          <Alert>
            <CheckCircle2Icon />
            <AlertTitle>Password Updated</AlertTitle>
            <AlertDescription>
              Your password has been reset. Redirecting to Sign In...
            </AlertDescription>
          </Alert>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="reset-email">Email</FieldLabel>
                <div className="flex items-center gap-2">
                  <Input
                    id="reset-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isSubmitting}
                    required
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={isSubmitting}
                    onClick={() => void handleSendOtp()}
                  >
                    <MailIcon data-icon="inline-start" />
                    {otpSent ? "Resend" : "Send OTP"}
                  </Button>
                </div>
              </Field>

              <Field>
                <FieldLabel htmlFor="reset-otp">6-Digit OTP</FieldLabel>
                <Input
                  id="reset-otp"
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
                <FieldLabel htmlFor="reset-new-password">
                  New Password
                </FieldLabel>
                <div className="relative">
                  <Input
                    id="reset-new-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Minimum 8 characters"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    disabled={isSubmitting}
                    className="pr-9"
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

              <Field>
                <FieldLabel htmlFor="reset-confirm-password">
                  Confirm Password
                </FieldLabel>
                <Input
                  id="reset-confirm-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={isSubmitting}
                  required
                />
              </Field>
            </FieldGroup>

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              <KeyRoundIcon data-icon="inline-start" />
              {isSubmitting ? "Updating password..." : "Verify OTP & Reset"}
            </Button>
          </form>
        )}

        <Button
          nativeButton={false}
          render={<Link href="/login" />}
          variant="ghost"
          size="sm"
          className="w-full"
        >
          Back to Sign In
        </Button>
      </CardContent>
    </Card>
  )
}
