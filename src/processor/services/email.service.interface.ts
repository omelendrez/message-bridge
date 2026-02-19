import { Message } from '../../shared/models/types'

export interface EmailMetadata {
  html?: string
}

export interface EmailService {
  send(message: Message & { metadata?: EmailMetadata }): Promise<void>
  verify?(): Promise<boolean>
}
