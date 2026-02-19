import { kafkaClient } from './shared/services/kafka-client.service'
import { ConsoleLogger, Logger } from './shared/services/logger.service'

const logger: Logger = new ConsoleLogger()

export async function checkStartup(): Promise<void> {
  logger.info('Running startup checks...')

  // Check required environment variables
  const requiredVars = [
    'KAFKA_BROKERS',
    'SENDGRID_API_KEY',
    'TWILIO_ACCOUNT_SID',
    'TWILIO_AUTH_TOKEN',
    'PORT'
  ]

  const missingVars: string[] = []
  const presentVars: string[] = []

  for (const varName of requiredVars) {
    const value = process.env[varName]
    if (!value) {
      missingVars.push(varName)
    } else {
      presentVars.push(varName)
    }
  }

  if (presentVars.length > 0) {
    logger.info('Environment variables configured', { variables: presentVars })
  }

  if (missingVars.length > 0) {
    logger.warn('Missing environment variables', { variables: missingVars })
  }

  // Test Kafka connection
  try {
    const admin = kafkaClient.admin()
    await admin.connect()
    const topics = await admin.listTopics()
    logger.info('Kafka connection OK', { availableTopics: topics })
    await admin.disconnect()
  } catch (err: unknown) {
    logger.error('Failed to connect to Kafka', {
      error: err instanceof Error ? err.message : 'Unknown error'
    })
  }

  logger.info('Startup checks completed')
}
