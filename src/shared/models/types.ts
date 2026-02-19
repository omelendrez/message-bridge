export enum MessageMethod {
  EMAIL = 'EMAIL',
  SMS = 'SMS'
}

export interface MessageMetadata {
  html?: string
  [key: string]: unknown
}

export interface Message {
  id: string
  method: MessageMethod
  recipients: string[]
  content: string
  subject?: string
  metadata?: MessageMetadata
  createdAt: Date
}

export interface MessageStatus {
  messageId: string
  status: 'pending' | 'delivered' | 'failed'
  attempts: number
  error?: string
  updatedAt: Date
}
