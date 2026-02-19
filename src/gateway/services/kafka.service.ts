import { Producer } from 'kafkajs'
import { Message } from '../../shared/models/types'
import { Logger } from '../../shared/services/logger.service'
import { withRetry } from '../../processor/utils/retry'
import { kafkaClient } from '../../shared/services/kafka-client.service'
import { config } from '../../shared/config'

export class KafkaService {
  private readonly producer: Producer
  private isInitialized = false

  constructor(
    private readonly topic: string,
    private readonly logger: Logger
  ) {
    this.producer = kafkaClient.producer({
      maxInFlightRequests: 1,
      idempotent: true,
      transactionalId: 'message-producer-tx',
      // Add size limits
      createPartitioner: undefined
    })
  }

  /**
   * Initializes the Kafka producer connection
   */
  public async initialize(): Promise<void> {
    try {
      await withRetry(
        async () => {
          await this.producer.connect()
          const admin = kafkaClient.admin()
          await admin.connect()

          try {
            await admin.createTopics({
              topics: [
                {
                  topic: this.topic,
                  numPartitions: 1,
                  replicationFactor: 1,
                  configEntries: [{ name: 'retention.ms', value: '-1' }]
                }
              ],
              waitForLeaders: true,
              timeout: 10000
            })
            this.logger.info('Topic created successfully:', {
              topic: this.topic
            })
          } catch (err) {
            // Topic might already exist, which is fine
            this.logger.warn('Topic creation failed:', { error: err })
          }

          const topics = await admin.listTopics()
          this.logger.info('Available Kafka topics:', { topics })
          await admin.disconnect()

          this.isInitialized = true
          this.logger.info('Kafka producer connected')
        },
        config.kafka.retry.retries,
        config.kafka.retry.initialRetryTime
      )
    } catch (error) {
      this.logger.error('Failed to connect to Kafka', { error })
      throw error
    }
  }

  /**
   * Publishes a message to Kafka
   * @param message Message to be published
   */
  public async publishMessage(message: Message): Promise<void> {
    if (!this.isInitialized) {
      throw new Error('Kafka producer not initialized')
    }

    await this.producer.send({
      topic: this.topic,
      messages: [
        {
          key: message.id,
          value: JSON.stringify(message)
        }
      ]
    })
  }

  /**
   * Checks if Kafka connection is alive
   */
  public isConnected(): boolean {
    return this.isInitialized
  }

  /**
   * Closes the Kafka producer connection
   */
  public async disconnect(): Promise<void> {
    await this.producer.disconnect()
    this.isInitialized = false
  }
}
