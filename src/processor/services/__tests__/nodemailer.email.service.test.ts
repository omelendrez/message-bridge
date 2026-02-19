import { NodemailerEmailService } from '../nodemailer.email.service'
import { Message, MessageMethod } from '../../../shared/models/types'
import { Logger } from '../../../shared/services/logger.service'
import { EmailService } from '../email.service.interface'
import nodemailer from 'nodemailer'
import type { SentMessageInfo } from 'nodemailer'

jest.mock('nodemailer')

// Mock sanitize-html to return input unchanged for testing
jest.mock('../../../shared/utils/sanitize', () => ({
  sanitizeEmailHtml: (html: string) => html
}))

describe('Nodemailer EmailService', () => {
  let emailService: EmailService
  let mockTransporter: jest.Mocked<nodemailer.Transporter>
  let mockLogger: jest.Mocked<Logger>

  beforeEach(() => {
    mockTransporter = {
      sendMail: jest.fn(),
      verify: jest.fn()
    } as unknown as jest.Mocked<nodemailer.Transporter>
    ;(nodemailer.createTransport as jest.Mock).mockReturnValue(mockTransporter)

    mockLogger = {
      info: jest.fn(),
      error: jest.fn(),
      warn: jest.fn(),
      debug: jest.fn()
    }

    const mockConfig = {
      host: 'smtp.example.com',
      port: 587,
      user: 'test@example.com',
      pass: 'password',
      from: 'noreply@example.com',
      secure: false,
      requireTls: true
    }

    emailService = new NodemailerEmailService(mockConfig, mockLogger)
  })

  it('should send email successfully', async () => {
    const message: Message = {
      id: 'test-id',
      method: MessageMethod.EMAIL,
      recipients: ['test@example.com'],
      subject: 'Test Subject',
      content: 'Test Content',
      createdAt: new Date()
    }

    mockTransporter.sendMail.mockResolvedValueOnce({} as SentMessageInfo)

    await emailService.send(message)

    expect(mockTransporter.sendMail).toHaveBeenCalledWith({
      from: 'noreply@example.com',
      to: 'test@example.com',
      subject: 'Test Subject',
      html: 'Test Content'
    })
  })

  it('should handle SMTP error', async () => {
    const message: Message = {
      id: 'test-id',
      method: MessageMethod.EMAIL,
      recipients: ['test@example.com'],
      subject: 'Test Subject',
      content: 'Test Content',
      createdAt: new Date()
    }

    const error = new Error('SMTP error')
    mockTransporter.sendMail.mockRejectedValueOnce(error)

    await expect(emailService.send(message)).rejects.toThrow('SMTP error')
  })

  it('should verify email transport successfully', async () => {
    // Arrange
    mockTransporter.verify.mockResolvedValueOnce(true)

    // Act
    const result = await emailService.verify?.()

    // Assert
    expect(result).toBe(true)
    expect(mockTransporter.verify).toHaveBeenCalled()
  })

  it('should handle verification failure', async () => {
    // Arrange
    const error = new Error('Verification failed')
    mockTransporter.verify.mockRejectedValueOnce(error)

    // Act
    const result = await emailService.verify?.()

    // Assert
    expect(result).toBe(false)
    expect(mockLogger.error).toHaveBeenCalledWith(
      'Email transport verification failed',
      { error }
    )
  })
})
