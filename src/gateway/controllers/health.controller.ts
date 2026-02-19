import { Request, Response } from 'express'
import { HealthCheckResponse } from '../types/api.types'
import { KafkaService } from '../services/kafka.service'

export class HealthController {
  constructor(private readonly kafkaService: KafkaService) {}

  /**
   * Checks the health status of the system
   * @returns Health check response with Kafka connection status
   */
  public async getHealth(req: Request, res: Response): Promise<void> {
    const isKafkaConnected = this.kafkaService.isConnected()

    const response: HealthCheckResponse = {
      status: isKafkaConnected ? 'healthy' : 'unhealthy',
      kafka: isKafkaConnected,
      timestamp: new Date(),
      uptime: process.uptime()
    }

    const statusCode = isKafkaConnected ? 200 : 503
    res.status(statusCode).json(response)
  }
}
