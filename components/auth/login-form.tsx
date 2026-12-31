"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { AlertCircleIcon, EyeIcon, EyeOffIcon, LogInIcon } from "lucide-react"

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
import { signIn } from "@/lib/auth-client"

export function LoginForm() {
  const router = useRouter()
  const [email, setEmail] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [showPassword, setShowPassword] = React.useState(false)
  const [isSubmitting, setIsSubmitting] = React.useState(false)
  const submitLockRef = React.useRef(false)
  const [error, setError] = React.useState<string | null>(null)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitLockRef.current || isSubmitting) return
    setError(null)

    const trimmedEmail = email.trim().toLowerCase()
    if (!trimmedEmail || !password) {
      setError("Email and password are required.")
      return
    }

    submitLockRef.current = true
    setIsSubmitting(true)

    try {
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
      setError("Network error while signing in. Please try again.")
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
          Sign in with the account credentials assigned by your administrator.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {error && (
          <Alert variant="destructive">
            <AlertCircleIcon />
            <AlertTitle>Sign In Failed</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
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

            <Field>
              <FieldLabel htmlFor="auth-password">Password</FieldLabel>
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
          </FieldGroup>

          <Button type="submit" className="w-full" disabled={isSubmitting}>
            <LogInIcon data-icon="inline-start" />
            {isSubmitting ? "Signing in..." : "Sign In"}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
