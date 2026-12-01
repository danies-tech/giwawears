export function parseOrderInput(input: unknown): {
  customer: { email: string | null }
  [key: string]: unknown
}
