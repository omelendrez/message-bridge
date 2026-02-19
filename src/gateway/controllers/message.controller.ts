import { Request, Response } from 'express'
import { v4 as uuidv4 } from 'uuid'
import { CreateMessageResponse } from '../types/api.types'
import { KafkaService } from '../services/kafka.service'
import { Message } from '../../shared/models/types'
import { messageSchema } from '../validators/message.validator'

/**
 * Handles incoming message creation requests and publishes them to Kafka
 */
export class MessageController {
  constructor(private readonly kafkaService: KafkaService) {}

  /**
   * Creates a new message and publishes it to Kafka
   * @param req Express request containing the message details
   * @param res Express response object
   * @throws {ValidationError} If the message request is invalid
   */
  public async createMessage(req: Request, res: Response): Promise<void> {
    // Validate request body
    const parseResult = messageSchema.safeParse(req.body)

    if (!parseResult.success) {
      const errors = parseResult.error.errors.map((e) => ({
        field: e.path.join('.'),
        message: e.message
      }))
      res.status(400).json({
        error: 'Validation failed',
        details: errors
      })
      return
    }

    const messageRequest = parseResult.data
    const messageId = uuidv4()

    const message: Message = {
      id: messageId,
      method: messageRequest.method,
      recipients: messageRequest.recipients,
      content: messageRequest.content,
      subject: messageRequest.subject,
      metadata: messageRequest.metadata,
      createdAt: new Date(),
    };

    await this.kafkaService.publishMessage(message);

    const response: CreateMessageResponse = {
      messageId,
      status: "accepted",
    };

    res.status(202).json(response);
  }
}
