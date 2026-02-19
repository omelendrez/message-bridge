import nodemailer, { Transporter } from 'nodemailer'
import { Message } from '../../shared/models/types'
import { Logger } from '../../shared/services/logger.service'
import { EmailService, EmailMetadata } from './email.service.interface'
import { sanitizeEmailHtml } from '../../shared/utils/sanitize'

/**
 * Configuration for Nodemailer email service
 */
interface NodemailerConfig {
  /** SMTP host address */
  host: string
  /** SMTP port number */
  port: number
  /** Username for SMTP authentication */
  user: string
  /** Password for SMTP authentication */
  pass: string
  /** Default sender email address */
  from: string
  /** Whether to use secure connection */
  secure: boolean
  /** Whether to require TLS */
  requireTls: boolean
}

export class NodemailerEmailService implements EmailService {
  private transporter: Transporter

  constructor(
    private readonly config: NodemailerConfig,
    private readonly logger: Logger
  ) {
    this.transporter = nodemailer.createTransport({
      pool: true,
      host: this.config.host,
      port: this.config.port,
      secure: this.config.secure,
      requireTLS: this.config.requireTls,
      auth: {
        user: this.config.user,
        pass: this.config.pass
      }
    })
  }

  /**
   * Sends an email using the configured transport
   * @param message Message to be sent
   */
  public async send(
    message: Message & { metadata?: EmailMetadata }
  ): Promise<void> {
    try {
      const htmlContent = message.metadata?.html || message.content
      const sanitizedHtml = sanitizeEmailHtml(htmlContent)

      await this.transporter.sendMail({
        from: this.config.from,
        to: message.recipients.join(','),
        subject: message.subject,
        html: sanitizedHtml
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

  /**
   * Verifies the email transport configuration
   */
  public async verify(): Promise<boolean> {
    try {
      await this.transporter.verify()
      return true
    } catch (error) {
      this.logger.error('Email transport verification failed', { error })
      return false
    }
  }

  /**
   * Closes the email transport connection pool
   */
  public close(): void {
    this.transporter.close()
  }
}
