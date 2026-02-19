import { Consumer } from 'kafkajs'
import { EmailService } from './email.service.interface'
import { SmsService } from './sms.service'
import {
  Message,
  MessageMethod,
  MessageStatus
} from '../../shared/models/types'
import { MessageStatusRepository } from '../repositories/message-status.repository'
import { Logger } from '../../shared/services/logger.service'
import { config } from '../../shared/config'
import { kafkaClient } from '../../shared/services/kafka-client.service'
import { NotificationService } from '../../shared/services/notification.service'
import { SendGridEmailService } from './sendgrid.email.service'
import { PostmarkEmailService } from './postmark.email.service'
import { NodemailerEmailService } from './nodemailer.email.service'

export class MessageProcessorService {
  private consumer: Consumer
  private readonly emailService: EmailService
  private isRunning = false

  constructor(
    private readonly smsService: SmsService,
    private readonly statusRepository: MessageStatusRepository,
    private readonly notificationService: NotificationService,
    private readonly logger: Logger
  ) {
    this.consumer = kafkaClient.consumer({ groupId: config.kafka.groupId })
    this.emailService = this.initializeEmailService()
  }

  /**
   * Stops the message processor and disconnects from Kafka
   */
  async stop(): Promise<void> {
    if (!this.isRunning) {
      return
    }

    this.logger.info('Stopping message processor...')

    try {
      await this.consumer.stop()
      await this.consumer.disconnect()
      this.isRunning = false
      this.logger.info('Message processor stopped successfully')
    } catch (error) {
      this.logger.error('Error stopping message processor', { error })
      throw error
    }
  }

  private initializeEmailService(): EmailService {
    const emailProvider =
      process.env.EMAIL_PROVIDER?.toLowerCase() || 'sendgrid'

    switch (emailProvider) {
      case 'postmark':
        this.logger.info('Using Postmark email service')
        return new PostmarkEmailService(
          {
            apiToken: config.postmark.apiToken,
            from: config.email.from
          },
          this.logger
        )
      case 'nodemailer':
        this.logger.info('Using Nodemailer email service')
        return new NodemailerEmailService(
          {
            host: config.email.host,
            port: config.email.port,
            user: config.email.user,
            pass: config.email.pass,
            from: config.email.from,
            secure: config.email.secure,
            requireTls: config.email.requireTls
          },
          this.logger
        )
      case 'sendgrid':
      default:
        this.logger.info('Using SendGrid email service')
        return new SendGridEmailService(
          {
            from: config.email.from,
            sendgrid: config.sendgrid
          },
          this.logger
        )
    }
  }

  async start(): Promise<void> {
    await this.consumer.connect()
    await this.consumer.subscribe({ topic: config.kafka.topic })
    this.isRunning = true

    await this.consumer.run({
      eachMessage: async ({ message }) => {
        const rawMessage = message.value?.toString() || ''
        try {
          const messageData = JSON.parse(rawMessage) as Message
          await this.processMessage(messageData)
        } catch (err) {
          this.logger.error('Failed to parse message', {
            error: err,
            rawMessage
          })
        }
      }
    })
  }

  private async processMessage(message: Message): Promise<void> {
    try {
      await this.updateMessageStatus(message.id, 'pending')

      switch (message.method) {
        case MessageMethod.EMAIL:
          this.logger.info('Processing email message', {
            messageId: message.id
          })
          await this.emailService.send(message)
          break
        case MessageMethod.SMS:
          this.logger.info('Processing SMS message', { messageId: message.id })
          await this.smsService.send(message)
          break
        default:
          throw new Error(
            `Unsupported message method: ${message.method as string}`
          )
      }

      await this.updateMessageStatus(message.id, 'delivered')
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : 'Unknown error'
      this.logger.error('Message processing failed', {
        messageId: message.id,
        error: errorMessage,
        method: message.method
      })
      await this.updateMessageStatus(message.id, 'failed', errorMessage)
      throw error // Re-throw to trigger Kafka retry mechanism
    }
  }

  private async updateMessageStatus(
    messageId: string,
    status: 'pending' | 'delivered' | 'failed',
    error?: string
  ): Promise<void> {
    const messageStatus: MessageStatus = {
      messageId,
      status,
      attempts: this.statusRepository.getAttempts(messageId) + 1,
      error,
      updatedAt: new Date()
    }

    this.statusRepository.save(messageStatus)

    // Send notification to webhook
    await this.notificationService.notifyStatus(messageStatus)
  }
}
