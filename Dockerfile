# Etapa de build
FROM node:20-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

# Etapa de producción
FROM node:20-alpine
WORKDIR /home/site/wwwroot

# Install production deps
COPY package*.json ./
RUN npm ci --omit=dev

# Copy app build output from builder
COPY --from=builder /app .

# Copy wait-for-it.sh from build context (project root)
COPY wait-for-it.sh .
RUN chmod +x wait-for-it.sh

# Wait for Kafka before starting the app
CMD ["./wait-for-it.sh", "kafka", "29092", "node", "dist/index.js"]
