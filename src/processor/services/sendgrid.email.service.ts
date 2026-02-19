import sgMail from '@sendgrid/mail'
import { Message } from '../../shared/models/types'
import { Logger } from '../../shared/services/logger.service'
import { EmailService, EmailMetadata } from './email.service.interface'
import { sanitizeEmailHtml } from '../../shared/utils/sanitize'

interface SendGridConfig {
  from: string
  sendgrid: {
    apiKey: string
  }
}

export class SendGridEmailService implements EmailService {
  constructor(
    private readonly config: SendGridConfig,
    private readonly logger: Logger
  ) {
    if (!this.config.sendgrid.apiKey) {
      throw new Error('SendGrid API key is required')
    }
    sgMail.setApiKey(this.config.sendgrid.apiKey)
  }

  public async send(
    message: Message & { metadata?: EmailMetadata }
  ): Promise<void> {
    if (!message.recipients?.length) {
      throw new Error('No recipients specified')
    }

    if (!message.content && !message.metadata?.html) {
      throw new Error('Message content is required')
    }

    try {
      const htmlContent = message.metadata?.html || message.content
      const sanitizedHtml = sanitizeEmailHtml(htmlContent)

      await sgMail.send({
        from: this.config.from,
        to: message.recipients,
        subject: message.subject || '',
        html: sanitizedHtml,
        text: message.content
      })
      this.logger.info('Email sent successfully', { messageId: message.id })
    } catch (error) {
      this.logger.error('Failed to send email', {
        error,
        messageId: message.id
      })
      throw error
    }
  }

  public async verify(): Promise<boolean> {
    try {
      // Try to send a test email to verify the configuration
      await sgMail.send({
        from: this.config.from,
        to: this.config.from, // Send to self
        subject: 'SendGrid Configuration Test',
        text: 'This is a test email to verify your SendGrid configuration.'
      })
      return true
    } catch (error) {
      this.logger.error('SendGrid configuration verification failed', { error })
      return false
    }
  }
}
