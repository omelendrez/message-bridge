import dotenv from 'dotenv'
import path from 'path'

// ✅ Load .env file only if not in production (Azure injects env vars automatically)
if (process.env.NODE_ENV !== 'production') {
  dotenv.config({ path: path.resolve(process.cwd(), '.env') })
}

type Environment = 'development' | 'production' | 'test'

const getEnvironment = (): Environment => {
  const env = process.env.NODE_ENV?.toLowerCase()
  if (env === 'production' || env === 'development' || env === 'test') {
    return env
  }
  return 'development'
}

const environment = getEnvironment()

interface KafkaConfig {
  clientId: string
  brokers: string[]
  topic: string
  groupId: string
  retry: {
    initialRetryTime: number
    retries: number
  }
}

interface RetryConfig {
  maxAttempts: number
  delayMs: number
}

interface RateLimitConfig {
  windowMs: number
  maxRequests: number
}

interface SecurityConfig {
  apiKey: string
  allowedOrigins: string[]
  rateLimit: RateLimitConfig
  maxBodySize: string
}

interface Config {
  env: Environment
  logging: {
    level: 'error' | 'warn' | 'info' | 'debug'
  }
  kafka: KafkaConfig
  email: {
    host: string
    port: number
    user: string
    pass: string
    from: string
    secure: boolean
    requireTls: boolean
  }
  sms: {
    accountSid: string
    authToken: string
    phoneNumber: string
  }
  sendgrid: {
    apiKey: string
    from: string
  }
  postmark: {
    apiToken: string
    from: string
  }
  server: {
    port: number
    metrics: {
      enabled: boolean
      port: number
    }
    from: string
  }
  webhook: {
    url: string
    apiKey: string
  }
  retry: RetryConfig
  security: SecurityConfig
}

const config: Config = {
  env: environment,
  logging: {
    level:
      (process.env.LOG_LEVEL?.toLowerCase() as
        | 'error'
        | 'warn'
        | 'info'
        | 'debug') || (environment === 'production' ? 'info' : 'debug')
  },
  kafka: {
    clientId: `message-bridge-${environment}`,
    brokers:
      process.env.KAFKA_BROKERS?.split(',') ||
      (environment === 'development' ? ['localhost:9092'] : []), // ✅ empty array if not set in production
    topic: process.env.KAFKA_TOPIC || 'messages',
    groupId: process.env.KAFKA_GROUP_ID || 'message-processor',
    retry: {
      initialRetryTime: 100,
      retries: 8
    }
  },
  email: {
    host: process.env.SMTP_HOST || 'localhost',
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.SMTP_FROM || 'noreply@yourdomain.com',
    secure: process.env.SMTP_SECURE === 'true',
    requireTls: process.env.SMTP_REQUIRE_TLS === 'true'
  },
  sms: {
    accountSid: process.env.TWILIO_ACCOUNT_SID || '',
    authToken: process.env.TWILIO_AUTH_TOKEN || '',
    phoneNumber: process.env.TWILIO_PHONE_NUMBER || ''
  },
  sendgrid: {
    apiKey: process.env.SENDGRID_API_KEY || '',
    from: process.env.SENDGRID_FROM || 'noreply@yourdomain.com'
  },
  postmark: {
    apiToken: process.env.POSTMARK_API_TOKEN || '',
    from: process.env.POSTMARK_FROM || 'noreply@yourdomain.com'
  },
  server: {
    port: Number(process.env.PORT) || 3000,
    metrics: {
      enabled: environment === 'production',
      port: Number(process.env.METRICS_PORT) || 9090
    },
    from: process.env.SMTP_FROM || 'noreply@yourdomain.com'
  },
  webhook: {
    url: process.env.WEBHOOK_URL || '',
    apiKey: process.env.WEBHOOK_API_KEY || ''
  },
  retry: {
    maxAttempts: Number(process.env.RETRY_MAX_ATTEMPTS) || 3,
    delayMs: Number(process.env.RETRY_DELAY_MS) || 2000
  },
  security: {
    apiKey: process.env.API_KEY || '',
    allowedOrigins: process.env.ALLOWED_ORIGINS?.split(',') || ['*'],
    rateLimit: {
      windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 60000,
      maxRequests: Number(process.env.RATE_LIMIT_MAX_REQUESTS) || 100
    },
    maxBodySize: process.env.MAX_BODY_SIZE || '1mb'
  }
}

class ConfigValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'ConfigValidationError'
  }
}

const validateConfig = (): void => {
  const errors: string[] = []

  // Critical validations
  if (config.kafka.brokers.length === 0) {
    errors.push('KAFKA_BROKERS is required')
  }

  if (environment === 'production') {
    if (!config.security.apiKey) {
      errors.push('API_KEY is required in production')
    }
  }

  // Warn about missing optional configs (don't fail)
  const warnings: string[] = []
  if (!config.sms.accountSid || !config.sms.authToken) {
    warnings.push('Twilio SMS credentials not configured')
  }
  if (!config.sendgrid.apiKey) {
    warnings.push('SendGrid API key not configured')
  }

  // Log configuration status (without sensitive data)
  if (process.env.NODE_ENV !== 'test') {
    const configStatus = {
      environment,
      kafka: {
        brokers: config.kafka.brokers.length > 0 ? 'configured' : 'missing',
        topic: config.kafka.topic
      },
      sms: config.sms.accountSid ? 'configured' : 'not configured',
      email: config.sendgrid.apiKey ? 'configured' : 'not configured',
      security: {
        apiKey: config.security.apiKey ? 'configured' : 'not configured',
        rateLimit: `${config.security.rateLimit.maxRequests} requests per ${config.security.rateLimit.windowMs}ms`
      }
    }
    // Use structured logging format
    // eslint-disable-next-line no-console
    console.log(JSON.stringify({ level: 'info', message: 'Configuration loaded', ...configStatus }))

    if (warnings.length > 0) {
      // eslint-disable-next-line no-console
      console.log(JSON.stringify({ level: 'warn', message: 'Configuration warnings', warnings }))
    }
  }

  // Throw if critical errors
  if (errors.length > 0) {
    throw new ConfigValidationError(`Configuration validation failed: ${errors.join(', ')}`)
  }
}
validateConfig()

export { ConfigValidationError }

export { config }
