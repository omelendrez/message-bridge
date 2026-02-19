#!/bin/bash

# Load .env file
set -a # export all variables
source .env
set +a

RESOURCE_GROUP=$PROJECT_NAME-dev-rg
VM_NAME=$PROJECT_NAME-message-bridge

echo "🔄 Fetching associated resources for VM: $VM_NAME"

# Get NIC ID and OS Disk Name
VM_INFO=$(az vm show --resource-group $RESOURCE_GROUP --name $VM_NAME \
  --query '{osDisk:storageProfile.osDisk.name, nic:networkProfile.networkInterfaces[0].id}' \
  --output json)

NIC_ID=$(echo "$VM_INFO" | jq -r .nic)
NIC_NAME=$(basename "$NIC_ID")
OS_DISK_NAME=$(echo "$VM_INFO" | jq -r .osDisk)

echo "🔹 NIC: $NIC_NAME"
echo "🔹 OS Disk: $OS_DISK_NAME"

# Get NSG ID and Name from NIC (if exists)
NSG_ID=$(az network nic show --resource-group $RESOURCE_GROUP --name $NIC_NAME \
  --query 'networkSecurityGroup.id' --output tsv 2>/dev/null)

if [[ -n "$NSG_ID" ]]; then
  NSG_NAME=$(basename "$NSG_ID")
  echo "🔹 NSG: $NSG_NAME"
else
  echo "ℹ️ No NSG attached to NIC."
fi

# Delete the VM
echo "🗑️ Deleting VM: $VM_NAME..."
az vm delete --resource-group $RESOURCE_GROUP --name $VM_NAME --yes

# Delete the NIC
echo "🗑️ Deleting NIC: $NIC_NAME..."
az network nic delete --resource-group $RESOURCE_GROUP --name $NIC_NAME

# Delete associated Public IP(s)
echo "🔍 Searching for Public IPs related to: $VM_NAME"
PUBLIC_IPS=$(az network public-ip list --resource-group $RESOURCE_GROUP \
  --query "[?contains(name, '$VM_NAME')].name" --output tsv)

for IP_NAME in $PUBLIC_IPS; do
  echo "🗑️ Deleting Public IP: $IP_NAME..."
  az network public-ip delete --resource-group $RESOURCE_GROUP --name $IP_NAME
done

# Delete the OS Disk
echo "🗑️ Deleting OS Disk: $OS_DISK_NAME..."
az disk delete --resource-group $RESOURCE_GROUP --name $OS_DISK_NAME --yes

# Delete the NSG if found
if [[ -n "$NSG_NAME" ]]; then
  echo "🗑️ Deleting NSG: $NSG_NAME..."
  az network nsg delete --resource-group $RESOURCE_GROUP --name $NSG_NAME
fi

echo "✅ Cleanup complete."
