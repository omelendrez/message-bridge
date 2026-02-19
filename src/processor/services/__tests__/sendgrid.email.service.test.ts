import sgMail from '@sendgrid/mail'
import { SendGridEmailService } from '../sendgrid.email.service'
import { Message, MessageMethod } from '../../../shared/models/types'
import { Logger } from '../../../shared/services/logger.service'
import { EmailService } from '../email.service.interface'

jest.mock('@sendgrid/mail', () => ({
  setApiKey: jest.fn(),
  send: jest.fn()
}))

// Mock sanitize-html to return input unchanged for testing
jest.mock('../../../shared/utils/sanitize', () => ({
  sanitizeEmailHtml: (html: string) => html
}))

/**
 * Test suite for SendGrid EmailService
 * Tests email sending functionality including success and error cases
 */
describe('SendGrid EmailService', () => {
  let emailService: EmailService
  let mockLogger: jest.Mocked<Logger>

  /**
   * Setup test environment before each test
   * Creates mock logger and initializes email service
   */
  beforeEach(() => {
    jest.clearAllMocks()

    mockLogger = {
      info: jest.fn(),
      error: jest.fn(),
      warn: jest.fn(),
      debug: jest.fn()
    }

    const mockConfig = {
      from: 'test@example.com',
      sendgrid: {
        apiKey: 'SG.test-api-key-mock'
      }
    }

    emailService = new SendGridEmailService(mockConfig, mockLogger)
  })

  /**
   * Clean up after each test
   */
  afterEach(() => {
    jest.clearAllMocks()
  })

  /**
   * Test successful email sending with basic content
   */
  it('should send email successfully', async () => {
    // Arrange
    const message: Message = {
      id: 'test-id',
      method: MessageMethod.EMAIL,
      recipients: ['recipient@example.com'],
      subject: 'Test Subject',
      content: 'Test Content',
      createdAt: new Date()
    }

    ;(sgMail.send as jest.Mock).mockResolvedValueOnce([{ statusCode: 202 }, {}])

    // Act
    await emailService.send(message)

    // Assert
    expect(sgMail.send).toHaveBeenCalledWith({
      from: 'test@example.com',
      to: ['recipient@example.com'],
      subject: 'Test Subject',
      html: 'Test Content',
      text: 'Test Content'
    })
    expect(mockLogger.info).toHaveBeenCalledWith('Email sent successfully', {
      messageId: 'test-id'
    })
  })

  it('should send email with HTML content from metadata', async () => {
    // Arrange
    const message: Message = {
      id: 'test-id',
      method: MessageMethod.EMAIL,
      recipients: ['recipient@example.com'],
      subject: 'Test Subject',
      content: 'Test Content',
      metadata: {
        html: '<p>HTML Content</p>'
      },
      createdAt: new Date()
    }

    ;(sgMail.send as jest.Mock).mockResolvedValueOnce([{ statusCode: 202 }, {}])

    // Act
    await emailService.send(message)

    // Assert
    expect(sgMail.send).toHaveBeenCalledWith({
      from: 'test@example.com',
      to: ['recipient@example.com'],
      subject: 'Test Subject',
      html: '<p>HTML Content</p>',
      text: 'Test Content'
    })
  })

  it('should throw error when no recipients specified', async () => {
    // Arrange
    const message: Message = {
      id: 'test-id',
      method: MessageMethod.EMAIL,
      recipients: [],
      subject: 'Test Subject',
      content: 'Test Content',
      createdAt: new Date()
    }

    // Act & Assert
    await expect(emailService.send(message)).rejects.toThrow(
      'No recipients specified'
    )
    expect(sgMail.send).not.toHaveBeenCalled()
  })

  it('should throw error when no content provided', async () => {
    // Arrange
    const message: Message = {
      id: 'test-id',
      method: MessageMethod.EMAIL,
      recipients: ['recipient@example.com'],
      subject: 'Test Subject',
      content: '',
      createdAt: new Date()
    }

    // Act & Assert
    await expect(emailService.send(message)).rejects.toThrow(
      'Message content is required'
    )
    expect(sgMail.send).not.toHaveBeenCalled()
  })

  it('should handle SendGrid API error', async () => {
    // Arrange
    const message: Message = {
      id: 'test-id',
      method: MessageMethod.EMAIL,
      recipients: ['recipient@example.com'],
      subject: 'Test Subject',
      content: 'Test Content',
      createdAt: new Date()
    }

    const error = new Error('SendGrid API Error')
    ;(sgMail.send as jest.Mock).mockRejectedValueOnce(error)

    // Act & Assert
    await expect(emailService.send(message)).rejects.toThrow(
      'SendGrid API Error'
    )
    expect(mockLogger.error).toHaveBeenCalledWith('Failed to send email', {
      error,
      messageId: 'test-id'
    })
  })

  it('should use empty string for undefined subject', async () => {
    // Arrange
    const message: Message = {
      id: 'test-id',
      method: MessageMethod.EMAIL,
      recipients: ['recipient@example.com'],
      content: 'Test Content',
      createdAt: new Date()
    }

    ;(sgMail.send as jest.Mock).mockResolvedValueOnce([{ statusCode: 202 }, {}])

    // Act
    await emailService.send(message)

    // Assert
    expect(sgMail.send).toHaveBeenCalledWith({
      from: 'test@example.com',
      to: ['recipient@example.com'],
      subject: '',
      html: 'Test Content',
      text: 'Test Content'
    })
  })
})
