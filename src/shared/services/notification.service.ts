import { Logger } from './logger.service'
import { config } from '../config'

/**
 * Response from the notification webhook
 */
interface NotificationResponse {
  success: boolean
}

/**
 * Payload for status notification
 */
interface StatusNotificationPayload {
  messageId: string
  status: 'pending' | 'delivered' | 'failed'
  error?: string
  attempts: number
  updatedAt: Date
}

/**
 * Service for sending notifications to webhook endpoints
 */
export class NotificationService {
  constructor(
    private readonly logger: Logger,
    private readonly webhookUrl = config.webhook.url
  ) {}

  /**
   * Sends a status update to the webhook endpoint
   */
  public async notifyStatus(payload: StatusNotificationPayload): Promise<void> {
    if (!this.webhookUrl) {
      return
    }

    try {
      const response = await fetch(this.webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.webhook.apiKey}`
        },
        body: JSON.stringify(payload)
      })

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`)
      }

      const data = (await response.json()) as NotificationResponse

      if (!data.success) {
        throw new Error('Webhook notification failed')
      }

      this.logger.info('Status notification sent successfully', {
        messageId: payload.messageId,
        status: payload.status
      })
    } catch (error) {
      this.logger.error('Failed to send status notification', {
        error,
        messageId: payload.messageId
      })
      // Don't throw error to prevent message processing failure
    }
  }
}
