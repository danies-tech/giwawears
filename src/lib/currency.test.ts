import { describe, expect, it } from 'vitest'
import { formatNaira } from './currency'

describe('formatNaira', () => {
  it('formats whole NGN values for the storefront', () => {
    expect(formatNaira(68000)).toBe('₦68,000')
  })
})

