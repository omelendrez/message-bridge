# Message Bridge Service

A robust message processing service that supports multiple email providers (SendGrid, Postmark, Nodemailer) and can be extended to support additional messaging channels.

## Features

- Multi-provider email support (SendGrid, Postmark, Nodemailer)
- SMS delivery via Twilio
- Kafka-based message queue
- **Webhook notifications for status updates** - Real-time status updates sent to external endpoints
- Health monitoring endpoints
- Comprehensive logging and error handling
- TypeScript support
- Docker containerization

## Docker Compose Setup

### Prerequisites

- Docker and Docker Compose installed
- Node.js 18+ (for local development)

### Quick Start

1. Clone the repository and navigate to the project directory:

```bash
git clone <repository-url>
cd whitelabel_message_bridge
```

2. Create a `.env` file with your configuration (copy from the Environment Setup section below)

3. Start all services using Docker Compose:

```bash
# For first-time setup (builds the message-bridge service):
docker-compose up -d --build

# For subsequent runs (uses existing images):
docker-compose up -d
```

**Note**: The `--build` flag is only needed for the first run to build the message-bridge service. Kafka UI authentication works with both commands.

This will start:
- **Zookeeper** (port 2181) - Kafka coordination service
- **Kafka** (port 9092) - Message broker
- **Kafka UI** (port 8081) - Web interface for Kafka management
- **Message Bridge Service** (port 3000) - Main application

### Kafka UI Access

The Kafka UI is accessible at `http://localhost:8081` with the following credentials:
- **Username**: `admin`
- **Password**: `supersecret`

The authentication is configured with `AUTH_TYPE: "LOGIN_FORM"` for secure access to the Kafka management interface.

**Note**: These credentials can be customized by setting the `KAFKA_UI_USERNAME` and `KAFKA_UI_PASSWORD` environment variables in your `.env` file.

### Service Management

**Start services:**
```bash
# First time (builds message-bridge service):
docker-compose up -d --build

# Subsequent runs (uses existing images):
docker-compose up -d
```

**Stop services:**
```bash
docker-compose down
```

**View logs:**
```bash
# All services
docker-compose logs -f

# Specific service
docker-compose logs -f message-bridge
docker-compose logs -f kafka
```

**Rebuild and restart:**
```bash
# Rebuild the message-bridge service
docker-compose up -d --build message-bridge

# Rebuild all services
docker-compose up -d --build
```

**Check service status:**
```bash
docker-compose ps
```

### Development Workflow

1. **Start infrastructure services only:**
```bash
docker-compose up -d zookeeper kafka kafka-ui
```

2. **Run the application locally:**
```bash
npm install
npm run dev
```

3. **Stop infrastructure:**
```bash
docker-compose down
```

## Azure Deployment

### Prerequisites

- Azure CLI installed and configured
- Docker installed locally
- Access to Azure Container Registry (ACR)
- Azure VM with Docker installed

### Environment Setup

1. Create a `.env` file in the project root:

```env
# Azure environment
PROJECT_NAME=your-project-name

# Kafka Configuration
KAFKA_TOPIC=messages
KAFKA_GROUP_ID=message-processor
KAFKA_BROKERS=kafka:29092
METRICS_PORT=9090

# Email Configuration
EMAIL_PROVIDER=sendgrid  # Options: sendgrid, postmark, nodemailer, smtp

# SendGrid Configuration
SENDGRID_API_KEY=your-sendgrid-api-key
SENDGRID_FROM=noreply@example.com

# Postmark Configuration
POSTMARK_API_TOKEN=your-api-token
POSTMARK_FROM=noreply@example.com

# Nodemailer Configuration
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=your-username
SMTP_PASS=your-password
SMTP_FROM=noreply@example.com
SMTP_SECURE=false
SMTP_REQUIRE_TLS=true

# SMS Configuration (Using Twilio)
TWILIO_ACCOUNT_SID=your-twilio-account-sid
TWILIO_AUTH_TOKEN=your-twilio-auth-token
TWILIO_PHONE_NUMBER=your-twilio-phone-number

# Server Configuration
NODE_ENV=production
LOG_LEVEL=info
PORT=3000

# Webhook Configuration
WEBHOOK_URL=https://your-webhook-endpoint.com/status-updates
WEBHOOK_API_KEY=your-webhook-api-key

# Kafka UI Authentication (Optional - for local development)
KAFKA_UI_AUTH_TYPE=LOGIN_FORM
KAFKA_UI_USERNAME=admin
KAFKA_UI_PASSWORD=supersecret
```

### Deployment

1. Make the deployment script executable:

```bash
chmod +x deploy-vm.sh
```

2. Run the deployment script:

```bash
./deploy-vm.sh
```

If you want to deploy to a VM in AWS:

```bash
./upload.sh
```

The script will:

- Build the Docker image
- Push it to Azure Container Registry
- Deploy the service to your Azure VM
- Set up the required environment variables
- Start the service

### Architecture

```mermaid
graph TB
    subgraph Client
        A[API Client] --> B[POST /api/messages]
        H[Health Check] --> I[GET /health]
    end

    subgraph MessageBridgeService
        B --> C[MessageController]
        I --> J[HealthController]

        C --> D[KafkaService]
        J --> D

        D -->|Publish| E[Kafka Topic]

        subgraph MessageProcessor
            E -->|Consume| F[MessageProcessorService]
            F -->|Status Update| G[MessageStatusRepository]
            F -->|Email| K[SendGrid Email Service]
            F -->|Email| X[Postmark Email Service]
            F -->|Email| Z[Nodemailer Email Service]
            F -->|SMS| L[Twilio SMS Service]
            F -->|Notify| M[Notification Service]
        end

        K -->|Send| N[SendGrid API]
        X -->|Send| Y[Postmark API]
        Z -->|Send| W[Nodemailer Server]
        L -->|Send| O[Twilio API]
        M -->|POST| P[Webhook API]
    end

    subgraph Infrastructure
        Q[Zookeeper]
        R[Kafka]
        S[Kafka UI]
        Q --- R
        R --- S
    end

    classDef primary fill:#2196f3,stroke:#1976d2,color:white
    classDef secondary fill:#4caf50,stroke:#388e3c,color:white
    classDef infrastructure fill:#757575,stroke:#616161,color:white
    classDef external fill:#ff9800,stroke:#f57c00,color:white

    class A,B,H,I primary
    class C,D,F,G,K,L,M,X,Z secondary
    class Q,R,S infrastructure
    class N,O,P,Y,W external
```

## Webhook Notifications

The service supports webhook notifications for real-time status updates. When a webhook URL is configured, the service will send POST requests to your endpoint whenever a message status changes.

### Webhook Configuration

Set the following environment variables to enable webhook notifications:

```env
WEBHOOK_URL=https://your-webhook-endpoint.com/status-updates
WEBHOOK_API_KEY=your-webhook-api-key
```

### Webhook Payload

The service sends POST requests with the following JSON payload:

```json
{
  "messageId": "uuid-of-the-message",
  "status": "pending|delivered|failed",
  "attempts": 1,
  "error": "Error message (only present for failed status)",
  "updatedAt": "2024-01-01T12:00:00.000Z"
}
```

### Status Updates

Webhook notifications are sent for the following statuses:

- **`pending`** - When message processing begins
- **`delivered`** - When message is successfully sent
- **`failed`** - When message processing fails (includes error details)

### Authentication

The service uses Bearer token authentication. Include your API key in the `WEBHOOK_API_KEY` environment variable, and the service will send it in the `Authorization` header:

```
Authorization: Bearer your-webhook-api-key
```

### Error Handling

- Webhook failures do not affect message processing
- Failed webhook attempts are logged but don't retry
- If no webhook URL is configured, notifications are silently skipped

### Example Webhook Endpoint

Your webhook endpoint should:
1. Accept POST requests
2. Return a JSON response with `{ "success": true }`
3. Handle the status updates asynchronously
4. Return appropriate HTTP status codes (2xx for success)

## License

This project is licensed under the MIT License - see the LICENSE file for details.
