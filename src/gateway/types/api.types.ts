import { MessageMethod } from '../../shared/models'

export interface MessageMetadata {
  html?: string
  [key: string]: unknown
}

export interface CreateMessageRequest {
  method: MessageMethod
  recipients: string[]
  content: string
  subject?: string
  metadata?: MessageMetadata
}

export interface CreateMessageResponse {
  messageId: string
  status: 'accepted'
}

export interface ErrorResponse {
  error: string
}

export interface HealthCheckResponse {
  status: 'healthy' | 'unhealthy'
  kafka: boolean
  timestamp: Date
  uptime: number
}
