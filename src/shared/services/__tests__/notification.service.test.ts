import { NotificationService } from '../notification.service'
import { Logger } from '../logger.service'

// Mock fetch
global.fetch = jest.fn()

// Mock config
jest.mock('../../config', () => ({
  config: {
    webhook: {
      url: 'https://webhook.example.com',
      apiKey: 'test-api-key'
    }
  }
}))

describe('NotificationService', () => {
  let notificationService: NotificationService
  let mockLogger: jest.Mocked<Logger>

  beforeEach(() => {
    jest.clearAllMocks()

    mockLogger = {
      info: jest.fn(),
      error: jest.fn(),
      warn: jest.fn(),
      debug: jest.fn()
    }

    notificationService = new NotificationService(mockLogger)
  })

  describe('notifyStatus', () => {
    const testPayload = {
      messageId: 'test-id',
      status: 'delivered' as const,
      attempts: 1,
      updatedAt: new Date()
    }

    it('should send notification successfully', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ success: true })
      })

      await notificationService.notifyStatus(testPayload)

      expect(global.fetch).toHaveBeenCalledWith(
        'https://webhook.example.com',
        expect.objectContaining({
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer test-api-key'
          }
        })
      )
      expect(mockLogger.info).toHaveBeenCalledWith(
        'Status notification sent successfully',
        expect.objectContaining({ messageId: 'test-id' })
      )
    })

    it('should handle HTTP error', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: false,
        status: 500
      })

      await notificationService.notifyStatus(testPayload)

      expect(mockLogger.error).toHaveBeenCalledWith(
        'Failed to send status notification',
        expect.any(Object)
      )
    })

    it('should handle webhook failure response', async () => {
      (global.fetch as jest.Mock).mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ success: false })
      })

      await notificationService.notifyStatus(testPayload)

      expect(mockLogger.error).toHaveBeenCalled()
    })

    it('should handle network error', async () => {
      (global.fetch as jest.Mock).mockRejectedValue(new Error('Network error'))

      await notificationService.notifyStatus(testPayload)

      expect(mockLogger.error).toHaveBeenCalledWith(
        'Failed to send status notification',
        expect.objectContaining({
          error: expect.any(Error),
          messageId: 'test-id'
        })
      )
    })

    it('should skip notification if no webhook URL', async () => {
      const serviceWithoutUrl = new NotificationService(mockLogger, '')

      await serviceWithoutUrl.notifyStatus(testPayload)

      expect(global.fetch).not.toHaveBeenCalled()
    })
  })
})
