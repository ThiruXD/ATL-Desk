const RESET_COOLDOWN_MS = 60 * 1000
const lastSentByEmail = new Map<string, number>()

/**
 * Sends a password-reset email via Resend HTTP API (Cloudflare Workers compatible).
 * Enforces a 60-second per-recipient cooldown to conserve Resend free-tier quota.
 */
export async function sendPasswordResetEmail(params: {
  to: string
  name?: string | null
  resetUrl: string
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
      <h2 style="margin:0 0 12px;font-size:18px;">ATL Desk — Reset Your Password</h2>
      <p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:#374151;">
        Hi ${displayName}, we received a request to reset your ATL Desk password. Click the button below to set a new password (link expires in 1 hour):
      </p>
      <p style="margin:0 0 20px;">
        <a href="${params.resetUrl}" style="display:inline-block;padding:10px 18px;background:#111827;color:#ffffff;text-decoration:none;border-radius:6px;font-size:14px;font-weight:600;">
          Reset Password
        </a>
      </p>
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
      subject: "ATL Desk — Password Reset Request",
      html,
      text: `Hi ${displayName},\n\nReset your ATL Desk password using this link (expires in 1 hour):\n${params.resetUrl}\n\nIf you did not request this, ignore this email.`,
    }),
  })

  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText)
    console.error("[Resend] Failed to send reset email:", errText)
    throw new Error("Could not send password reset email.")
  }

  return { sent: true }
}
