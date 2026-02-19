import { MessageStatus } from '../../shared/models/types'

/**
 * Repository for managing message statuses
 */
export class MessageStatusRepository {
  private messageStatuses: Map<string, MessageStatus> = new Map()

  /**
   * Saves the status of a message
   */
  save(status: MessageStatus): void {
    this.messageStatuses.set(status.messageId, status)
  }

  /**
   * Gets the status of a message
   */
  getStatus(messageId: string): MessageStatus | undefined {
    return this.messageStatuses.get(messageId)
  }

  /**
   * Gets the number of attempts for a message
   */
  getAttempts(messageId: string): number {
    return this.messageStatuses.get(messageId)?.attempts || 0
  }

  /**
   * Clears old message statuses
   */
  cleanup(olderThan: Date): void {
    for (const [id, status] of this.messageStatuses) {
      if (status.updatedAt < olderThan) {
        this.messageStatuses.delete(id)
      }
    }
  }
}
