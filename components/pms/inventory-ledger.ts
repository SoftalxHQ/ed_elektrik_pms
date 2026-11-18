import { newId } from "@/lib/utils"
import type { StockMovement } from "./types"

export const WAREHOUSE_LOCATION = "warehouse"

export function staffLocation(staffId: string) {
  return `staff:${staffId}`
}

export function getLocationBalance(movements: StockMovement[], materialId: string, location: string) {
  return movements.reduce((balance, movement) => {
    if (movement.materialId !== materialId) return balance
    if (movement.destination === location) return balance + movement.quantity
    if (movement.source === location) return balance - movement.quantity
    return balance
  }, 0)
}

export function getMaterialBalances(movements: StockMovement[], materialId: string) {
  return {
    warehouse: getLocationBalance(movements, materialId, WAREHOUSE_LOCATION),
    staffCustody: [...new Set(
      movements
        .filter((movement) => movement.materialId === materialId)
        .flatMap((movement) => [movement.source, movement.destination].filter((location) => location.startsWith("staff:"))),
    )].reduce((sum, location) => sum + getLocationBalance(movements, materialId, location), 0),
  }
}

export function buildMovement(input: Omit<StockMovement, "id" | "reference" | "createdAt"> & { id?: string; reference?: string; createdAt?: string }): StockMovement {
  const id = input.id ?? newId()
  return {
    ...input,
    id,
    reference: input.reference ?? `MOV-${new Date().getFullYear()}-${id.slice(0, 8).toUpperCase()}`,
    createdAt: input.createdAt ?? new Date().toISOString(),
  }
}

export function appendMovement(movements: StockMovement[], movement: StockMovement) {
  if (movements.some((entry) => entry.id === movement.id || entry.reference === movement.reference)) {
    return { movements, error: "This movement has already been recorded." }
  }
  if (!Number.isFinite(movement.quantity) || movement.quantity <= 0) {
    return { movements, error: "Enter a quantity greater than zero." }
  }
  if (movement.source !== "external" && getLocationBalance(movements, movement.materialId, movement.source) < movement.quantity) {
    return { movements, error: "This movement would create a negative material balance." }
  }
  return { movements: [movement, ...movements], error: "" }
}
