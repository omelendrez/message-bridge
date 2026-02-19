import { ServerClient } from 'postmark'
import { Message } from '../../shared/models/types'
import { Logger } from '../../shared/services/logger.service'
import { sanitizeEmailHtml } from '../../shared/utils/sanitize'

/**
 * Configuration for Postmark email service
 */
interface PostmarkConfig {
  /** Postmark API token */
  apiToken: string
  /** Default sender email address */
  from: string
}

interface EmailMetadata {
  html?: string
}

export class PostmarkEmailService {
  private client: ServerClient

  constructor(
    private readonly config: PostmarkConfig,
    private readonly logger: Logger
  ) {
    this.client = new ServerClient(this.config.apiToken)
  }

  /**
   * Sends an email using Postmark
   * @param message Message to be sent
   */
  public async send(
    message: Message & { metadata?: EmailMetadata }
  ): Promise<void> {
    try {
      const htmlContent = message.metadata?.html || message.content
      const sanitizedHtml = sanitizeEmailHtml(htmlContent)

      await this.client.sendEmail({
        From: this.config.from,
        To: message.recipients.join(','),
        Subject: message.subject || '',
        HtmlBody: sanitizedHtml
      })
      this.logger.info('Email sent successfully via Postmark', {
        messageId: message.id
      })
    } catch (error) {
      this.logger.error('Failed to send email via Postmark', {
        error,
        messageId: message.id
      })
      throw error
    }
  }

  /**
   * Verifies the Postmark configuration
   */
  public async verify(): Promise<boolean> {
    try {
      // Postmark doesn't have a direct verify method, so we'll check the API token
      await this.client.getServer()
      return true
    } catch (error) {
      this.logger.error('Postmark configuration verification failed', { error })
      return false
    }
  }
}
