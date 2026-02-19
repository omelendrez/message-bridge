import { withRetry, RetryError } from '../retry'

describe('withRetry', () => {
  it('should return result on first successful attempt', async () => {
    const operation = jest.fn().mockResolvedValue('success')

    const result = await withRetry(operation, 3, 10)

    expect(result).toBe('success')
    expect(operation).toHaveBeenCalledTimes(1)
  })

  it('should retry on failure and succeed', async () => {
    const operation = jest
      .fn()
      .mockRejectedValueOnce(new Error('Fail 1'))
      .mockRejectedValueOnce(new Error('Fail 2'))
      .mockResolvedValue('success')

    const result = await withRetry(operation, 3, 10)

    expect(result).toBe('success')
    expect(operation).toHaveBeenCalledTimes(3)
  })

  it('should throw RetryError after all attempts fail', async () => {
    const operation = jest.fn().mockRejectedValue(new Error('Always fails'))

    await expect(withRetry(operation, 3, 10)).rejects.toThrow(RetryError)
    expect(operation).toHaveBeenCalledTimes(3)
  })

  it('should include original error message in RetryError', async () => {
    const operation = jest.fn().mockRejectedValue(new Error('Original error'))

    await expect(withRetry(operation, 2, 10)).rejects.toThrow('Original error')
  })

  it('should set attempts property on RetryError', async () => {
    const operation = jest.fn().mockRejectedValue(new Error('Fail'))

    try {
      await withRetry(operation, 3, 10)
    } catch (error) {
      expect(error).toBeInstanceOf(RetryError)
      expect((error as RetryError).attempts).toBe(3)
    }
  })

  it('should work with single attempt', async () => {
    const operation = jest.fn().mockRejectedValue(new Error('Fail'))

    await expect(withRetry(operation, 1, 10)).rejects.toThrow(RetryError)
    expect(operation).toHaveBeenCalledTimes(1)
  })
})
