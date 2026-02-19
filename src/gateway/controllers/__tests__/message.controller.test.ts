import { Request, Response } from 'express'
import { MessageController } from '../message.controller'
import { KafkaService } from '../../services/kafka.service'
import { MessageMethod } from '../../../shared/models/types'

describe('MessageController', () => {
  let controller: MessageController
  let mockKafkaService: jest.Mocked<KafkaService>
  let mockRequest: Partial<Request>
  let mockResponse: Partial<Response>

  beforeEach(() => {
    mockKafkaService = {
      publishMessage: jest.fn(),
      initialize: jest.fn(),
      isConnected: jest.fn(),
      disconnect: jest.fn()
    } as unknown as jest.Mocked<KafkaService>

    controller = new MessageController(mockKafkaService)

    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    }
  })

  describe('createMessage', () => {
    it('should create email message successfully', async () => {
      mockRequest = {
        body: {
          method: MessageMethod.EMAIL,
          recipients: ['test@example.com'],
          content: 'Test content',
          subject: 'Test subject'
        }
      }

      await controller.createMessage(mockRequest as Request, mockResponse as Response)

      expect(mockKafkaService.publishMessage).toHaveBeenCalled()
      expect(mockResponse.status).toHaveBeenCalledWith(202)
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'accepted',
          messageId: expect.any(String)
        })
      )
    })

    it('should create SMS message successfully', async () => {
      mockRequest = {
        body: {
          method: MessageMethod.SMS,
          recipients: ['+12025551234'],
          content: 'Test SMS content'
        }
      }

      await controller.createMessage(mockRequest as Request, mockResponse as Response)

      expect(mockKafkaService.publishMessage).toHaveBeenCalled()
      expect(mockResponse.status).toHaveBeenCalledWith(202)
    })

    it('should return 400 for invalid email recipients', async () => {
      mockRequest = {
        body: {
          method: MessageMethod.EMAIL,
          recipients: ['not-an-email'],
          content: 'Test content',
          subject: 'Test subject'
        }
      }

      await controller.createMessage(mockRequest as Request, mockResponse as Response)

      expect(mockKafkaService.publishMessage).not.toHaveBeenCalled()
      expect(mockResponse.status).toHaveBeenCalledWith(400)
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          error: 'Validation failed'
        })
      )
    })

    it('should return 400 for missing content', async () => {
      mockRequest = {
        body: {
          method: MessageMethod.EMAIL,
          recipients: ['test@example.com'],
          subject: 'Test subject'
        }
      }

      await controller.createMessage(mockRequest as Request, mockResponse as Response)

      expect(mockResponse.status).toHaveBeenCalledWith(400)
    })

    it('should return 400 for email without subject', async () => {
      mockRequest = {
        body: {
          method: MessageMethod.EMAIL,
          recipients: ['test@example.com'],
          content: 'Test content'
        }
      }

      await controller.createMessage(mockRequest as Request, mockResponse as Response)

      expect(mockResponse.status).toHaveBeenCalledWith(400)
    })

    it('should return 400 for empty recipients', async () => {
      mockRequest = {
        body: {
          method: MessageMethod.EMAIL,
          recipients: [],
          content: 'Test content',
          subject: 'Test subject'
        }
      }

      await controller.createMessage(mockRequest as Request, mockResponse as Response)

      expect(mockResponse.status).toHaveBeenCalledWith(400)
    })

    it('should return 400 for invalid SMS phone number', async () => {
      mockRequest = {
        body: {
          method: MessageMethod.SMS,
          recipients: ['1234'], // Invalid phone number
          content: 'Test content'
        }
      }

      await controller.createMessage(mockRequest as Request, mockResponse as Response)

      expect(mockResponse.status).toHaveBeenCalledWith(400)
    })

    it('should handle metadata correctly', async () => {
      mockRequest = {
        body: {
          method: MessageMethod.EMAIL,
          recipients: ['test@example.com'],
          content: 'Test content',
          subject: 'Test subject',
          metadata: { html: '<p>HTML content</p>' }
        }
      }

      await controller.createMessage(mockRequest as Request, mockResponse as Response)

      expect(mockKafkaService.publishMessage).toHaveBeenCalledWith(
        expect.objectContaining({
          metadata: { html: '<p>HTML content</p>' }
        })
      )
    })
  })
})
