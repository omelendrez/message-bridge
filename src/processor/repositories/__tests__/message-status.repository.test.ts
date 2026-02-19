import { MessageStatusRepository } from '../message-status.repository'
import { MessageStatus } from '../../../shared/models/types'

describe('MessageStatusRepository', () => {
  let repository: MessageStatusRepository

  beforeEach(() => {
    repository = new MessageStatusRepository()
  })

  it('should save and retrieve message attempts', () => {
    // Arrange
    const messageId = 'test-message-id'
    const status: MessageStatus = {
      messageId,
      status: 'pending',
      attempts: 1,
      updatedAt: new Date()
    }

    // Act
    repository.save(status)
    const attempts = repository.getAttempts(messageId)

    // Assert
    expect(attempts).toBe(1)
  })

  it('should return 0 attempts for non-existent message', () => {
    // Arrange
    const messageId = 'non-existent-id'

    // Act
    const attempts = repository.getAttempts(messageId)

    // Assert
    expect(attempts).toBe(0)
  })

  it('should get message status', () => {
    // Arrange
    const messageId = 'test-message-id'
    const status: MessageStatus = {
      messageId,
      status: 'pending',
      attempts: 1,
      updatedAt: new Date()
    }

    // Act
    repository.save(status)
    const retrievedStatus = repository.getStatus(messageId)

    // Assert
    expect(retrievedStatus).toEqual(status)
  })

  it('should return undefined for non-existent message status', () => {
    // Arrange
    const messageId = 'non-existent-id'

    // Act
    const status = repository.getStatus(messageId)

    // Assert
    expect(status).toBeUndefined()
  })

  it('should cleanup old message statuses', () => {
    // Arrange
    const oldDate = new Date('2024-01-01')
    const newDate = new Date('2024-03-01')
    const cutoffDate = new Date('2024-02-01')

    const oldStatus: MessageStatus = {
      messageId: 'old-message',
      status: 'delivered',
      attempts: 1,
      updatedAt: oldDate
    }

    const newStatus: MessageStatus = {
      messageId: 'new-message',
      status: 'delivered',
      attempts: 1,
      updatedAt: newDate
    }

    repository.save(oldStatus)
    repository.save(newStatus)

    // Act
    repository.cleanup(cutoffDate)

    // Assert
    expect(repository.getStatus('old-message')).toBeUndefined()
    expect(repository.getStatus('new-message')).toEqual(newStatus)
  })
})
