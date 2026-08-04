import { describe, expect, it } from 'vitest'
import { dynamicModelTiers, formatDiscount } from './format'

describe('dynamicModelTiers', () => {
  it('parses a flat tier and applies the TokenPlan ratio', () => {
    expect(
      dynamicModelTiers('tier("base", p * 2.5 + c * 15)', 0.15),
    ).toEqual([
      { label: '基础档', input: 0.375, output: 2.25 },
    ])
  })

  it('parses multiple pricing tiers', () => {
    const expression = [
      'p <= 200000',
      '? tier("standard", p * 3 + c * 15)',
      ': tier("long_context", p * 6 + c * 22.5)',
    ].join(' ')

    expect(dynamicModelTiers(expression, 0.15)).toEqual([
      { label: '标准档', input: 0.45, output: 2.25 },
      { label: '长上下文', input: 0.9, output: 3.375 },
    ])
  })

  it('ignores request rules after the expression', () => {
    expect(
      dynamicModelTiers(
        'v1:tier("base", p * 5 + c * 25)|||when(header("x") has "fast") * 6',
        0.15,
      ),
    ).toEqual([
      { label: '基础档', input: 0.75, output: 3.75 },
    ])
  })

  it('parses cache, image, and audio prices', () => {
    expect(
      dynamicModelTiers(
        'tier("base", p * 2 + c * 8 + cr * 0.2 + cc * 2.5 + cc1h * 4 + img * 3 + img_o * 6 + ai * 5 + ao * 10)',
        0.15,
      ),
    ).toEqual([
      {
        label: '基础档',
        input: 0.3,
        output: 1.2,
        cacheRead: 0.03,
        cacheCreate: 0.375,
        cacheCreate1h: 0.6,
        imageInput: 0.45,
        imageOutput: 0.9,
        audioInput: 0.75,
        audioOutput: 1.5,
      },
    ])
  })
})

describe('formatDiscount', () => {
  it('converts a group ratio to Chinese discount notation', () => {
    expect(formatDiscount(0.15)).toBe('1.5 折')
    expect(formatDiscount(0.01)).toBe('0.1 折')
    expect(formatDiscount(1)).toBe('10 折')
  })
})
