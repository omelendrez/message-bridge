import express from 'express'
import helmet from 'helmet'
import cors from 'cors'
import rateLimit from 'express-rate-limit'
import { Server } from 'http'

import { ConsoleLogger } from './shared/services/logger.service'
import { KafkaService } from './gateway/services/kafka.service'
import { MessageController } from './gateway/controllers/message.controller'
import { HealthController } from './gateway/controllers/health.controller'
import { config } from './shared/config/index'
import { MessageProcessorService } from './processor/services/message-processor.service'
import { SmsService } from './processor/services/sms.service'
import { MessageStatusRepository } from './processor/repositories/message-status.repository'
import { NotificationService } from './shared/services/notification.service'
import { checkStartup } from './checkup-startup'
import { authMiddleware } from './gateway/middleware/auth.middleware'

// Cleanup interval handle for status repository
let cleanupInterval: NodeJS.Timeout | null = null
let server: Server | null = null
let kafkaService: KafkaService | null = null
let messageProcessor: MessageProcessorService | null = null

const logger = new ConsoleLogger()

async function gracefulShutdown(signal: string): Promise<void> {
  logger.info(`Received ${signal}. Starting graceful shutdown...`)

  // Stop accepting new connections
  if (server) {
    server.close(() => {
      logger.info('HTTP server closed')
    })
  }

  // Clear cleanup interval
  if (cleanupInterval) {
    clearInterval(cleanupInterval)
    logger.info('Status cleanup interval cleared')
  }

  // Stop message processor
  if (messageProcessor) {
    try {
      await messageProcessor.stop()
    } catch (error) {
      logger.error('Error stopping message processor', { error })
    }
  }

  // Disconnect Kafka
  if (kafkaService) {
    try {
      await kafkaService.disconnect()
      logger.info('Kafka disconnected')
    } catch (error) {
      logger.error('Error disconnecting Kafka', { error })
    }
  }

  logger.info('Graceful shutdown complete')
  process.exit(0)
}

async function bootstrap(): Promise<void> {
  const app = express()

  await checkStartup()

  // Security middleware
  app.use(helmet())

  // CORS configuration
  const corsOptions: cors.CorsOptions = {
    origin: config.security.allowedOrigins.includes('*')
      ? '*'
      : config.security.allowedOrigins,
    methods: ['GET', 'POST'],
    allowedHeaders: ['Content-Type', 'X-API-Key'],
    maxAge: 86400 // 24 hours
  }
  app.use(cors(corsOptions))

  // Body parser with size limit
  app.use(express.json({ limit: config.security.maxBodySize }))

  // Rate limiting
  const limiter = rateLimit({
    windowMs: config.security.rateLimit.windowMs,
    max: config.security.rateLimit.maxRequests,
    message: {
      error: 'Too many requests',
      message: 'Please try again later'
    },
    standardHeaders: true,
    legacyHeaders: false
  })
  app.use('/api/', limiter)

  // Initialize services
  kafkaService = new KafkaService(config.kafka.topic, logger)
  await kafkaService.initialize()

  const notificationService = new NotificationService(logger)
  const smsService = new SmsService(logger)
  const statusRepository = new MessageStatusRepository()
  messageProcessor = new MessageProcessorService(
    smsService,
    statusRepository,
    notificationService,
    logger
  )
  await messageProcessor.start()
  logger.info('Message processor started')

  // Setup periodic cleanup for status repository (every hour, clean entries older than 24 hours)
  cleanupInterval = setInterval(
    () => {
      const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000)
      statusRepository.cleanup(oneDayAgo)
      logger.debug('Status repository cleanup completed')
    },
    60 * 60 * 1000
  ) // Run every hour

  // Initialize controllers
  const messageController = new MessageController(kafkaService)
  const healthController = new HealthController(kafkaService)

  // Health endpoint (no auth required)
  app.get('/health', (req, res, next) => {
    healthController.getHealth(req, res).catch(next)
  })

  // API routes with authentication
  app.post('/api/messages', authMiddleware, (req, res, next) => {
    messageController.createMessage(req, res).catch(next)
  })

  // Error handler
  app.use(
    (
      err: unknown,
      req: express.Request,
      res: express.Response,
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      next: express.NextFunction
    ) => {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error'
      logger.error('Unhandled error:', { error: errorMessage })
      res.status(500).json({
        error: 'Internal server error',
        message:
          process.env.NODE_ENV === 'development' ? errorMessage : undefined
      })
    }
  )

  const port = config.server.port
  server = app.listen(port, () => {
    logger.info(`Server is running on port ${port}`)
  })

  // Register signal handlers for graceful shutdown
  process.on('SIGTERM', () => gracefulShutdown('SIGTERM'))
  process.on('SIGINT', () => gracefulShutdown('SIGINT'))
}

bootstrap().catch((err) => {
  logger.error('Failed to start application', { error: err })
  process.exit(1)
})
