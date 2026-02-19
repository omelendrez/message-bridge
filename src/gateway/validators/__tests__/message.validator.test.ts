import { messageSchema } from '../message.validator'
import { MessageMethod } from '../../../shared/models/types'

describe('messageSchema', () => {
  describe('valid inputs', () => {
    it('should accept valid email message', () => {
      const input = {
        method: MessageMethod.EMAIL,
        recipients: ['test@example.com'],
        content: 'Test content',
        subject: 'Test subject'
      }

      const result = messageSchema.safeParse(input)
      expect(result.success).toBe(true)
    })

    it('should accept valid SMS message', () => {
      const input = {
        method: MessageMethod.SMS,
        recipients: ['+12025551234'],
        content: 'Test SMS content'
      }

      const result = messageSchema.safeParse(input)
      expect(result.success).toBe(true)
    })

    it('should accept email with multiple recipients', () => {
      const input = {
        method: MessageMethod.EMAIL,
        recipients: ['test1@example.com', 'test2@example.com'],
        content: 'Test content',
        subject: 'Test subject'
      }

      const result = messageSchema.safeParse(input)
      expect(result.success).toBe(true)
    })

    it('should accept message with metadata', () => {
      const input = {
        method: MessageMethod.EMAIL,
        recipients: ['test@example.com'],
        content: 'Test content',
        subject: 'Test subject',
        metadata: { html: '<p>HTML content</p>' }
      }

      const result = messageSchema.safeParse(input)
      expect(result.success).toBe(true)
    })
  })

  describe('invalid inputs', () => {
    it('should reject empty recipients', () => {
      const input = {
        method: MessageMethod.EMAIL,
        recipients: [],
        content: 'Test content',
        subject: 'Test subject'
      }

      const result = messageSchema.safeParse(input)
      expect(result.success).toBe(false)
    })

    it('should reject invalid email addresses', () => {
      const input = {
        method: MessageMethod.EMAIL,
        recipients: ['not-an-email'],
        content: 'Test content',
        subject: 'Test subject'
      }

      const result = messageSchema.safeParse(input)
      expect(result.success).toBe(false)
    })

    it('should reject invalid phone numbers for SMS', () => {
      const input = {
        method: MessageMethod.SMS,
        recipients: ['1234'], // Invalid E.164 format
        content: 'Test content'
      }

      const result = messageSchema.safeParse(input)
      expect(result.success).toBe(false)
    })

    it('should reject email without subject', () => {
      const input = {
        method: MessageMethod.EMAIL,
        recipients: ['test@example.com'],
        content: 'Test content'
      }

      const result = messageSchema.safeParse(input)
      expect(result.success).toBe(false)
    })

    it('should reject empty content', () => {
      const input = {
        method: MessageMethod.EMAIL,
        recipients: ['test@example.com'],
        content: '',
        subject: 'Test subject'
      }

      const result = messageSchema.safeParse(input)
      expect(result.success).toBe(false)
    })

    it('should reject too many recipients', () => {
      const recipients = Array.from({ length: 101 }, (_, i) => `test${i}@example.com`)
      const input = {
        method: MessageMethod.EMAIL,
        recipients,
        content: 'Test content',
        subject: 'Test subject'
      }

      const result = messageSchema.safeParse(input)
      expect(result.success).toBe(false)
    })

    it('should reject content that exceeds max length', () => {
      const input = {
        method: MessageMethod.EMAIL,
        recipients: ['test@example.com'],
        content: 'x'.repeat(100001), // Over 100KB
        subject: 'Test subject'
      }

      const result = messageSchema.safeParse(input)
      expect(result.success).toBe(false)
    })

    it('should reject invalid method', () => {
      const input = {
        method: 'invalid',
        recipients: ['test@example.com'],
        content: 'Test content',
        subject: 'Test subject'
      }

      const result = messageSchema.safeParse(input)
      expect(result.success).toBe(false)
    })
  })
})
