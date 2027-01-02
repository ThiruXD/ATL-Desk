import { hashPassword } from "better-auth/crypto"
import { and, eq } from "drizzle-orm"
import { NextResponse } from "next/server"

import { getDb } from "@/db"
import { account, user, verification } from "@/db/schema"
import { sendPasswordResetOtpEmail } from "@/lib/email/resend"

const OTP_TTL_MS = 10 * 60 * 1000

function generateSixDigitOtp(): string {
  const arr = new Uint32Array(1)
  crypto.getRandomValues(arr)
  return String(100000 + (arr[0] % 900000))
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { email?: string }
    const email = String(body.email ?? "").trim().toLowerCase()

    if (!email || !email.includes("@")) {
      return NextResponse.json(
        { error: "A valid email address is required." },
        { status: 400 }
      )
    }

    const db = getDb()
    const [targetUser] = await db
      .select({ id: user.id, name: user.name, isActive: user.isActive })
      .from(user)
      .where(eq(user.email, email))
      .limit(1)

    // Silently succeed if user doesn't exist or is inactive to protect privacy and Resend quota
    if (!targetUser || !targetUser.isActive) {
      return NextResponse.json({ ok: true })
    }

    const identifier = `pwd-otp:${email}`
    const otp = generateSixDigitOtp()
    const now = new Date()
    const expiresAt = new Date(now.getTime() + OTP_TTL_MS)

    await db
      .delete(verification)
      .where(eq(verification.identifier, identifier))

    await db.insert(verification).values({
      id: crypto.randomUUID(),
      identifier,
      value: otp,
      expiresAt,
      createdAt: now,
      updatedAt: now,
    })

    await sendPasswordResetOtpEmail({
      to: email,
      name: targetUser.name,
      otp,
    })

    return NextResponse.json({ ok: true })
  } catch (error) {
    const statusCode =
      typeof (error as { statusCode?: number })?.statusCode === "number"
        ? (error as { statusCode: number }).statusCode
        : 500
    const message =
      error instanceof Error ? error.message : "Failed to send OTP."
    return NextResponse.json({ error: message }, { status: statusCode })
  }
}

export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as {
      email?: string
      otp?: string
      newPassword?: string
    }
    const email = String(body.email ?? "").trim().toLowerCase()
    const otp = String(body.otp ?? "").trim()
    const newPassword = String(body.newPassword ?? "")

    if (!email || !/^\d{6}$/.test(otp)) {
      return NextResponse.json(
        { error: "Valid email and 6-digit OTP are required." },
        { status: 400 }
      )
    }
    if (newPassword.length < 8) {
      return NextResponse.json(
        { error: "New password must be at least 8 characters." },
        { status: 400 }
      )
    }

    const db = getDb()
    const identifier = `pwd-otp:${email}`

    const [otpRow] = await db
      .select({
        id: verification.id,
        value: verification.value,
        expiresAt: verification.expiresAt,
      })
      .from(verification)
      .where(eq(verification.identifier, identifier))
      .limit(1)

    if (!otpRow || otpRow.value !== otp || otpRow.expiresAt <= new Date()) {
      return NextResponse.json(
        { error: "Invalid or expired OTP." },
        { status: 400 }
      )
    }

    const [targetUser] = await db
      .select({ id: user.id })
      .from(user)
      .where(eq(user.email, email))
      .limit(1)

    if (!targetUser) {
      return NextResponse.json({ error: "User not found." }, { status: 404 })
    }

    const hashedPassword = await hashPassword(newPassword)
    const now = new Date()

    const [existingAccount] = await db
      .select({ id: account.id })
      .from(account)
      .where(
        and(
          eq(account.userId, targetUser.id),
          eq(account.providerId, "credential")
        )
      )
      .limit(1)

    if (existingAccount) {
      await db
        .update(account)
        .set({ password: hashedPassword, updatedAt: now })
        .where(eq(account.id, existingAccount.id))
    } else {
      await db.insert(account).values({
        id: crypto.randomUUID(),
        accountId: targetUser.id,
        providerId: "credential",
        userId: targetUser.id,
        password: hashedPassword,
        createdAt: now,
        updatedAt: now,
      })
    }

    await db
      .delete(verification)
      .where(eq(verification.identifier, identifier))

    return NextResponse.json({ ok: true })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Failed to reset password."
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
