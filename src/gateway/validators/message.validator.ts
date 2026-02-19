import { z } from 'zod'
import { MessageMethod } from '../../shared/models/types'

// Phone number validation for SMS (E.164 format)
const phoneRegex = /^\+[1-9]\d{1,14}$/

// Flexible recipient validation based on message method
const recipientSchema = z.string().min(1).max(320) // Max email length per RFC 5321

export const messageSchema = z
  .object({
    method: z.nativeEnum(MessageMethod),
    recipients: z.array(recipientSchema).min(1).max(100), // Max 100 recipients per request
    subject: z.string().min(1).max(998).optional(), // RFC 2822 subject line limit
    content: z.string().min(1).max(100000), // 100KB max content
    metadata: z
      .record(z.unknown())
      .optional()
      .refine(
        (data) => {
          if (!data) return true
          const json = JSON.stringify(data)
          return json.length <= 10000 // 10KB max metadata
        },
        { message: 'Metadata must be less than 10KB' }
      )
  })
  .refine(
    (data) => {
      // Validate recipients based on method
      if (data.method === MessageMethod.EMAIL) {
        return data.recipients.every((r) => z.string().email().safeParse(r).success)
      }
      if (data.method === MessageMethod.SMS) {
        return data.recipients.every((r) => phoneRegex.test(r))
      }
      return true
    },
    {
      message: 'Invalid recipient format for the specified method'
    }
  )
  .refine(
    (data) => {
      // Email requires subject
      if (data.method === MessageMethod.EMAIL && !data.subject) {
        return false
      }
      return true
    },
    {
      message: 'Subject is required for email messages',
      path: ['subject']
    }
  )

export type MessageInput = z.infer<typeof messageSchema>

