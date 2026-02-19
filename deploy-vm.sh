#!/bin/bash
az login
# Load .env file
set -a # export all variables
source .env
set +a

RESOURCE_GROUP=$PROJECT_NAME-dev-rg
VM_NAME=$PROJECT_NAME-message-bridge

# Set variables
LOCATION="westus"
ADMIN_USER="azureuser"
IMAGE="Ubuntu2204"
VM_SIZE="Standard_B1ms"
OPEN_PORTS="22 3000 8081"
PRIORITY_START=1001

# Create VM
az vm create \
  --resource-group $RESOURCE_GROUP \
  --name $VM_NAME \
  --image $IMAGE \
  --size $VM_SIZE \
  --admin-username $ADMIN_USER \
  --generate-ssh-keys \
  --output json

# Assign public DNS name (using VM name as DNS label)
echo "🌐 Assigning public DNS name: $VM_NAME.westus.cloudapp.azure.com"
az network public-ip update \
  --resource-group $RESOURCE_GROUP \
  --name "$VM_NAME-ip" \
  --dns-name $VM_NAME

# Open required ports
PRIORITY=$PRIORITY_START
for port in $OPEN_PORTS; do
  echo "🔓 Opening port $port with priority $PRIORITY..."
  az vm open-port \
    --resource-group $RESOURCE_GROUP \
    --name $VM_NAME \
    --port $port \
    --priority $PRIORITY
  PRIORITY=$((PRIORITY + 1))
done

# Install Docker on the VM
echo "🐳 Installing Docker..."
az vm run-command invoke \
  --resource-group $RESOURCE_GROUP \
  --name $VM_NAME \
  --command-id RunShellScript \
  --scripts '
    curl -fsSL https://get.docker.com -o get-docker.sh
    sh get-docker.sh
    usermod -aG docker azureuser
    systemctl enable docker
    systemctl start docker
  '

# ✅ FIXED: get the IP before using it
PUBLIC_IP=$(az vm show \
  --resource-group $RESOURCE_GROUP \
  --name $VM_NAME \
  --show-details \
  --query publicIps \
  -o tsv)

# Wait for SSH
echo "⏳ Waiting for SSH to become available at $PUBLIC_IP..."
until ssh -o StrictHostKeyChecking=no -o ConnectTimeout=5 azureuser@$PUBLIC_IP 'echo SSH is ready' 2>/dev/null; do
  sleep 5
done

# Sync files
echo "📡 Syncing files to $PUBLIC_IP..."
rsync -avz \
  package.json package-lock.json tsconfig.json .env \
  src public docker-compose.yml Dockerfile wait-for-it.sh \
  azureuser@$PUBLIC_IP:/home/azureuser/app/

# Launch the app
echo "🚀 Starting Docker Compose remotely..."
ssh azureuser@$PUBLIC_IP <<'EOF'
cd ~/app
sudo docker compose up -d --build
EOF

echo "✅ VM $VM_NAME created and configured with Docker and open ports."
echo
echo "🌍 Health endpoint at http://$VM_NAME.westus.cloudapp.azure.com:3000/health"
echo "🌍 Kafka endpoint at http://$VM_NAME.westus.cloudapp.azure.com:8081"
echo
echo "🔑 SSH command: ssh $ADMIN_USER@$PUBLIC_IP"
echo "🔑 Drop VM command: ./drop-vm.sh"
