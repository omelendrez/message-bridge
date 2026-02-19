import { MessageStatusRepository } from '../../repositories/message-status.repository'
import { NotificationService } from '../../../shared/services/notification.service'
import { Logger } from '../../../shared/services/logger.service'

// Create mock functions at module scope
const mockConnect = jest.fn().mockResolvedValue(undefined)
const mockDisconnect = jest.fn().mockResolvedValue(undefined)
const mockStop = jest.fn().mockResolvedValue(undefined)
const mockSubscribe = jest.fn().mockResolvedValue(undefined)
const mockRun = jest.fn().mockResolvedValue(undefined)

// Mock dependencies BEFORE imports
jest.mock('../../../shared/services/kafka-client.service', () => ({
  kafkaClient: {
    consumer: () => ({
      connect: mockConnect,
      disconnect: mockDisconnect,
      stop: mockStop,
      subscribe: mockSubscribe,
      run: mockRun
    })
  }
}))

jest.mock('../../../shared/config', () => ({
  config: {
    kafka: {
      groupId: 'test-group',
      topic: 'test-topic'
    },
    sendgrid: {
      apiKey: 'SG.test-api-key-valid-format'
    },
    email: {
      from: 'test@example.com'
    }
  }
}))

// Mock the email services to avoid initialization issues
jest.mock('../sendgrid.email.service', () => ({
  SendGridEmailService: jest.fn().mockImplementation(() => ({
    send: jest.fn().mockResolvedValue(undefined),
    verify: jest.fn().mockResolvedValue(true)
  }))
}))

// Import after mocks
import { MessageProcessorService } from '../message-processor.service'
import { SmsService } from '../sms.service'

describe('MessageProcessorService', () => {
  let processor: MessageProcessorService
  let mockSmsService: jest.Mocked<SmsService>
  let mockStatusRepository: jest.Mocked<MessageStatusRepository>
  let mockNotificationService: jest.Mocked<NotificationService>
  let mockLogger: jest.Mocked<Logger>

  beforeEach(() => {
    jest.clearAllMocks()

    mockSmsService = {
      send: jest.fn()
    } as unknown as jest.Mocked<SmsService>

    mockStatusRepository = {
      save: jest.fn(),
      getStatus: jest.fn(),
      getAttempts: jest.fn().mockReturnValue(0),
      cleanup: jest.fn()
    } as unknown as jest.Mocked<MessageStatusRepository>

    mockNotificationService = {
      notifyStatus: jest.fn().mockResolvedValue(undefined)
    } as unknown as jest.Mocked<NotificationService>

    mockLogger = {
      info: jest.fn(),
      error: jest.fn(),
      warn: jest.fn(),
      debug: jest.fn()
    }

    processor = new MessageProcessorService(
      mockSmsService,
      mockStatusRepository,
      mockNotificationService,
      mockLogger
    )
  })

  describe('start', () => {
    it('should connect consumer and subscribe to topic', async () => {
      await processor.start()

      expect(mockConnect).toHaveBeenCalled()
      expect(mockSubscribe).toHaveBeenCalledWith({ topic: 'test-topic' })
      expect(mockRun).toHaveBeenCalled()
    })
  })

  describe('stop', () => {
    it('should stop and disconnect consumer', async () => {
      await processor.start()
      await processor.stop()

      expect(mockStop).toHaveBeenCalled()
      expect(mockDisconnect).toHaveBeenCalled()
      expect(mockLogger.info).toHaveBeenCalledWith('Message processor stopped successfully')
    })

    it('should do nothing if not running', async () => {
      // Reset mocks to track calls specifically for this test
      mockStop.mockClear()
      mockDisconnect.mockClear()

      await processor.stop()

      expect(mockStop).not.toHaveBeenCalled()
      expect(mockDisconnect).not.toHaveBeenCalled()
    })

    it('should log error on failure', async () => {
      await processor.start()
      mockStop.mockRejectedValueOnce(new Error('Stop failed'))

      await expect(processor.stop()).rejects.toThrow('Stop failed')
      expect(mockLogger.error).toHaveBeenCalledWith(
        'Error stopping message processor',
        expect.any(Object)
      )
    })
  })
})
