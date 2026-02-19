import { Message, MessageMethod } from '../../../shared/models/types'
import { Logger } from '../../../shared/services/logger.service'

// Mock sanitize first
jest.mock('../../../shared/utils/sanitize', () => ({
  sanitizeEmailHtml: (html: string) => html
}))

// Mock functions stored at module level
const mockSendEmail = jest.fn()
const mockGetServer = jest.fn()

// Mock postmark module - return a factory function that returns the mock
jest.mock('postmark', () => {
  return {
    ServerClient: function () {
      return {
        sendEmail: mockSendEmail,
        getServer: mockGetServer
      }
    }
  }
})

import { PostmarkEmailService } from '../postmark.email.service'

describe('Postmark EmailService', () => {
  let emailService: PostmarkEmailService
  let mockLogger: jest.Mocked<Logger>

  beforeEach(() => {
    jest.clearAllMocks()
    mockSendEmail.mockReset()
    mockGetServer.mockReset()

    mockLogger = {
      info: jest.fn(),
      error: jest.fn(),
      warn: jest.fn(),
      debug: jest.fn()
    }

    const mockConfig = {
      apiToken: 'test-token',
      from: 'test@example.com'
    }

    emailService = new PostmarkEmailService(mockConfig, mockLogger)
  })

  it('should send email successfully', async () => {
    const message: Message = {
      id: 'test-id',
      method: MessageMethod.EMAIL,
      recipients: ['recipient@example.com'],
      subject: 'Test Subject',
      content: 'Test Content',
      createdAt: new Date()
    }

    mockSendEmail.mockResolvedValueOnce({
      ErrorCode: 0,
      Message: 'OK'
    })

    await emailService.send(message)

    expect(mockSendEmail).toHaveBeenCalledWith({
      From: 'test@example.com',
      To: 'recipient@example.com',
      Subject: 'Test Subject',
      HtmlBody: 'Test Content'
    })
    expect(mockLogger.info).toHaveBeenCalledWith('Email sent successfully via Postmark', {
      messageId: 'test-id'
    })
  })

  it('should send email with HTML content from metadata', async () => {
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

    mockSendEmail.mockResolvedValueOnce({
      ErrorCode: 0,
      Message: 'OK'
    })

    await emailService.send(message)

    expect(mockSendEmail).toHaveBeenCalledWith({
      From: 'test@example.com',
      To: 'recipient@example.com',
      Subject: 'Test Subject',
      HtmlBody: '<p>HTML Content</p>'
    })
  })

  it('should handle Postmark API error', async () => {
    const message: Message = {
      id: 'test-id',
      method: MessageMethod.EMAIL,
      recipients: ['recipient@example.com'],
      subject: 'Test Subject',
      content: 'Test Content',
      createdAt: new Date()
    }

    const error = new Error('Postmark API Error')
    mockSendEmail.mockRejectedValueOnce(error)

    await expect(emailService.send(message)).rejects.toThrow('Postmark API Error')
    expect(mockLogger.error).toHaveBeenCalledWith('Failed to send email via Postmark', {
      error,
      messageId: 'test-id'
    })
  })

  it('should verify Postmark configuration successfully', async () => {
    mockGetServer.mockResolvedValueOnce({ ID: 1, Name: 'Test Server' })

    const result = await emailService.verify()

    expect(result).toBe(true)
    expect(mockGetServer).toHaveBeenCalled()
  })

  it('should handle verification failure', async () => {
    const error = new Error('Invalid API token')
    mockGetServer.mockRejectedValueOnce(error)

    const result = await emailService.verify()

    expect(result).toBe(false)
    expect(mockLogger.error).toHaveBeenCalledWith('Postmark configuration verification failed', {
      error
    })
  })
})
