import twilio from 'twilio'
import { Message } from '../../shared/models'
import { withRetry } from '../utils/retry'
import { DeliveryError } from '../../shared/models/error.model'
import { config } from '../../shared/config'
import { Logger } from '../../shared/services/logger.service'

export class SmsService {
  private client: twilio.Twilio

  constructor(private readonly logger?: Logger) {
    if (!config.sms.accountSid || !config.sms.authToken) {
      throw new Error('SMS credentials are required')
    }
    this.client = twilio(config.sms.accountSid, config.sms.authToken)
  }

  async send(message: Message): Promise<void> {
    try {
      await withRetry(
        async () => {
          await Promise.all(
            message.recipients.map((recipient) =>
              this.client.messages.create({
                body: message.content,
                to: recipient,
                from: config.sms.phoneNumber
              })
            )
          )
        },
        config.retry.maxAttempts,
        config.retry.delayMs
      )
    } catch (error) {
      this.logger?.error('Failed to send SMS after retries', {
        error,
        messageId: message.id
      })
      throw new DeliveryError('SMS sending failed permanently')
    }
  }
}
