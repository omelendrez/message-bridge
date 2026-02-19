#!/bin/bash

# Ruta a tu clave privada SSH
SSH_KEY="$HOME/.ssh/id_rsa_org3" # Use the actual path to your SSH key

# Usuario y dirección IP de la VM
REMOTE_USER="ubuntu"
REMOTE_HOST="123.123.123.123" # Use the actual IP address of the VM

# Ruta remota donde se subirán los archivos
REMOTE_PATH="/home/ubuntu/nodeapp/whitelabel_message_bridge-main"

# Archivos y carpetas a copiar
FILES=(
  package.json
  package-lock.json
  tsconfig.json
  .env
  src
  docker-compose.yml
  Dockerfile
  wait-for-it.sh
)

echo "📤 Subiendo archivos a $REMOTE_USER@$REMOTE_HOST:$REMOTE_PATH"

rsync -avz -e "ssh -i $SSH_KEY" "${FILES[@]}" "$REMOTE_USER@$REMOTE_HOST:$REMOTE_PATH"

if [ $? -eq 0 ]; then
  echo "✅ Subida completada con éxito"
else
  echo "❌ Error al subir archivos"
fi
