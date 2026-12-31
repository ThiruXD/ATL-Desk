export type BrickCostCategory = "manufacturing" | "delivery"

export interface BrickCostRecord {
  id: string
  brickType: string
  costPerBrick: number
  isActive: boolean
  updatedAt: string
}

export interface BrickCostInput {
  category: BrickCostCategory
  brickType: string
  costPerBrick: number
  isActive?: boolean
}

export function validateBrickCostInput(payload: unknown): {
  valid: true
  data: BrickCostInput
} | {
  valid: false
  error: string
} {
  if (!payload || typeof payload !== "object") {
    return { valid: false, error: "Invalid request payload." }
  }

  const record = payload as Record<string, unknown>
  const category = record.category
  if (category !== "manufacturing" && category !== "delivery") {
    return {
      valid: false,
      error: "Category must be either 'manufacturing' or 'delivery'.",
    }
  }

  const rawType = typeof record.brickType === "string" ? record.brickType.trim() : ""
  if (!rawType) {
    return { valid: false, error: "Brick type is required." }
  }

  const cost = Number(record.costPerBrick)
  if (!Number.isFinite(cost) || cost < 0) {
    return {
      valid: false,
      error: "Cost per brick must be a valid non-negative number.",
    }
  }

  const isActive =
    typeof record.isActive === "boolean" ? record.isActive : true

  return {
    valid: true,
    data: {
      category,
      brickType: rawType,
      costPerBrick: Math.round(cost * 10000) / 10000,
      isActive,
    },
  }
}
