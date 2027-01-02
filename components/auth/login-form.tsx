"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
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
import { authClient, signIn } from "@/lib/auth-client"

export function LoginForm() {
  const router = useRouter()
  const [mode, setMode] = React.useState<"signin" | "forgot">("signin")
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [showPassword, setShowPassword] = React.useState(false)
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const submitLockRef = React.useRef(false)
  const [error, setError] = React.useState<string | null>(null)
  const [resetSent, setResetSent] = React.useState(false)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitLockRef.current || isSubmitting) return
    setError(null)
    setResetSent(false)

    const trimmedEmail = email.trim().toLowerCase()
    if (!trimmedEmail) {
      setError("Email is required.")
      return
    }
    if (mode === "signin" && !password) {
      setError("Email and password are required.")
      return
    }

    submitLockRef.current = true
    setIsSubmitting(true)

    try {
      if (mode === "forgot") {
        const redirectTo =
          typeof window !== "undefined"
            ? `${window.location.origin}/reset-password`
            : "/reset-password"
        const result = await authClient.requestPasswordReset({
          email: trimmedEmail,
          redirectTo,
        })
        if (result.error) {
          setError(result.error.message ?? "Could not send reset link.")
          return
        }
        setResetSent(true)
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

      router.push("/")
      router.refresh()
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
            : "Enter your account email to receive a password reset link."}
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {error && (
          <Alert variant="destructive">
            <AlertCircleIcon />
            <AlertTitle>
              {mode === "signin" ? "Sign In Failed" : "Reset Request Failed"}
            </AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {resetSent && (
          <Alert>
            <CheckCircle2Icon />
            <AlertTitle>Check Your Email</AlertTitle>
            <AlertDescription>
              If an active account exists for {email.trim().toLowerCase()}, a
              password reset link has been sent via Resend.
            </AlertDescription>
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
                disabled={isSubmitting}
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
                      setMode("forgot")
                      setError(null)
                      setResetSent(false)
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
          </FieldGroup>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {mode === "signin" ? (
              <>
                <LogInIcon data-icon="inline-start" />
                {isSubmitting ? "Signing in..." : "Sign In"}
              </>
            ) : (
              <>
                <MailIcon data-icon="inline-start" />
                {isSubmitting ? "Sending link..." : "Send Reset Link"}
              </>
            )}
          </Button>

          {mode === "forgot" && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => {
                setMode("signin")
                setError(null)
                setResetSent(false)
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
