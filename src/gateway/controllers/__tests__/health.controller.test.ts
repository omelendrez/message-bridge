import { Request, Response } from 'express'
import { HealthController } from '../health.controller'
import { KafkaService } from '../../services/kafka.service'

describe('HealthController', () => {
  let controller: HealthController
  let mockKafkaService: jest.Mocked<KafkaService>
  let mockRequest: Partial<Request>
  let mockResponse: Partial<Response>

  beforeEach(() => {
    mockKafkaService = {
      isConnected: jest.fn(),
      publishMessage: jest.fn(),
      initialize: jest.fn(),
      disconnect: jest.fn()
    } as unknown as jest.Mocked<KafkaService>

    controller = new HealthController(mockKafkaService)

    mockRequest = {}
    mockResponse = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn()
    }
  })

  describe('getHealth', () => {
    it('should return healthy status when Kafka is connected', async () => {
      mockKafkaService.isConnected.mockReturnValue(true)

      await controller.getHealth(mockRequest as Request, mockResponse as Response)

      expect(mockResponse.status).toHaveBeenCalledWith(200)
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'healthy',
          kafka: true,
          timestamp: expect.any(Date),
          uptime: expect.any(Number)
        })
      )
    })

    it('should return unhealthy status when Kafka is disconnected', async () => {
      mockKafkaService.isConnected.mockReturnValue(false)

      await controller.getHealth(mockRequest as Request, mockResponse as Response)

      expect(mockResponse.status).toHaveBeenCalledWith(503)
      expect(mockResponse.json).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'unhealthy',
          kafka: false
        })
      )
    })
  })
})
