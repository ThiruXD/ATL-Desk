export type BrickCostCategory =
  | "manufacturing"
  | "delivery"
  | "day_wage"
  | "transport_rate"

export interface BrickCostRecord {
  id: string
  brickType: string
  workType?: string
  costPerBrick: number
  isActive: boolean
  updatedAt: string
}

export interface LabourDayWageRecord {
  id: string
  labourRole: string
  costPerDay: number
  isActive: boolean
  updatedAt: string
}

export interface TransportDriverRateRecord {
  id: string
  vehicleType: string
  costPerLoad: number
  isActive: boolean
  updatedAt: string
}

export interface CostSettingInput {
  category: BrickCostCategory
  label: string
  workType?: string
  amount: number
  isActive?: boolean
}

export function validateCostSettingInput(payload: unknown):
  | {
      valid: true
      data: CostSettingInput
    }
  | {
      valid: false
      error: string
    } {
  if (!payload || typeof payload !== "object") {
    return { valid: false, error: "Invalid request payload." }
  }

  const record = payload as Record<string, unknown>
  const category = record.category
  if (
    category !== "manufacturing" &&
    category !== "delivery" &&
    category !== "day_wage" &&
    category !== "transport_rate"
  ) {
    return {
      valid: false,
      error:
        "Category must be 'manufacturing', 'delivery', 'day_wage', or 'transport_rate'.",
    }
  }

  const rawLabel =
    typeof record.label === "string"
      ? record.label.trim()
      : typeof record.brickType === "string"
        ? record.brickType.trim()
        : typeof record.labourRole === "string"
          ? record.labourRole.trim()
          : typeof record.vehicleType === "string"
            ? record.vehicleType.trim()
            : ""

  if (!rawLabel) {
    return {
      valid: false,
      error:
        category === "day_wage"
          ? "Labour role / type is required."
          : category === "transport_rate"
            ? "Vehicle / load type is required."
            : "Brick type is required.",
    }
  }

  const rawAmount =
    record.amount ??
    record.costPerBrick ??
    record.costPerDay ??
    record.costPerLoad
  const amount = Number(rawAmount)
  if (!Number.isFinite(amount) || amount < 0) {
    return {
      valid: false,
      error:
        category === "day_wage"
          ? "Cost per day must be a valid non-negative number."
          : category === "transport_rate"
            ? "Cost per load must be a valid non-negative number."
            : "Cost per brick must be a valid non-negative number.",
    }
  }

  const isActive =
    typeof record.isActive === "boolean" ? record.isActive : true

  const workType =
    typeof record.workType === "string" && record.workType.trim()
      ? record.workType.trim()
      : "Ground Floor"

  return {
    valid: true,
    data: {
      category,
      label: rawLabel,
      workType,
      amount: Math.round(amount * 10000) / 10000,
      isActive,
    },
  }
}
