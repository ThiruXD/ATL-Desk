const RESET_COOLDOWN_MS = 60 * 1000
const lastSentByEmail = new Map<string, number>()

/**
 * Sends a 6-digit password-reset OTP email via Resend HTTP API (Cloudflare Workers compatible).
 * Enforces a 60-second per-recipient cooldown to conserve Resend free-tier quota.
 */
export async function sendPasswordResetOtpEmail(params: {
  to: string
  name?: string | null
  otp: string
}): Promise<{ sent: boolean; skippedReason?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim()
  if (!apiKey) {
    console.warn("[Resend] RESEND_API_KEY is not configured; skipping email.")
    return { sent: false, skippedReason: "RESEND_API_KEY not configured" }
  }

  const recipient = params.to.trim().toLowerCase()
  const now = Date.now()
  const lastSent = lastSentByEmail.get(recipient) ?? 0
  if (now - lastSent < RESET_COOLDOWN_MS) {
    return { sent: false, skippedReason: "Cooldown active" }
  }
  lastSentByEmail.set(recipient, now)

  const from =
    process.env.RESEND_FROM_EMAIL?.trim() || "ATL Desk <onboarding@resend.dev>"
  const displayName = params.name?.trim() || "Operator"

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#111827;">
      <h2 style="margin:0 0 12px;font-size:18px;">ATL Desk — Password Reset OTP</h2>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:#374151;">
        Hi ${displayName}, use the 6-digit OTP below to reset your ATL Desk password (expires in 10 minutes):
      </p>
      <div style="margin:0 0 20px;padding:14px 20px;background:#f3f4f6;border-radius:8px;text-align:center;font-family:ui-monospace,monospace;font-size:28px;font-weight:700;letter-spacing:6px;color:#111827;">
        ${params.otp}
      </div>
      <p style="margin:0;font-size:12px;color:#6b7280;">
        If you did not request this, you can safely ignore this email.
      </p>
    </div>
  `

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [recipient],
      subject: `ATL Desk — Password Reset OTP: ${params.otp}`,
      html,
      text: `Hi ${displayName},\n\nYour ATL Desk password reset OTP is: ${params.otp}\n\nThis code expires in 10 minutes. If you did not request this, ignore this email.`,
    }),
  })

  if (!res.ok) {
    let errMessage = "Could not send OTP email."
    try {
      const errBody = (await res.json()) as { message?: string }
      if (errBody?.message) errMessage = errBody.message
    } catch {
      const errText = await res.text().catch(() => res.statusText)
      if (errText) errMessage = errText
    }
    console.error("[Resend] Failed to send OTP email:", errMessage)
    const err = new Error(errMessage) as Error & { statusCode?: number }
    err.statusCode = res.status
    throw err
  }

  return { sent: true }
}
