#!/usr/bin/env bash
set -euo pipefail

# config 
AWS_REGION="us-east-1"
SSM_PATH="/brain-cache/prod/web/"
CONTAINER_NAME="brain-cache-web"
NETWORK_NAME="brain-cache"
IMAGE_URI="${IMAGE_URI:?IMAGE_URI not set}"
PORT_MAPPING="3000:3000"

echo "Starting deployment for $CONTAINER_NAME..."

# Keep the other deployment from pruning an image before its container starts.
umask 077
exec {deploy_lock_fd}>>"/tmp/brain-cache-deploy-$UID.lock"
flock "$deploy_lock_fd"

# pull latest image
echo "Pulling latest image..."
docker pull "$IMAGE_URI"

echo "Fetching secrets from SSM..."
env_file=$(mktemp)
trap 'rm -f "$env_file"' EXIT

aws ssm get-parameters-by-path \
  --region "$AWS_REGION" \
  --path "$SSM_PATH" \
  --with-decryption \
  --output json \
  | jq -er '
      [.Parameters[] | {key: (.Name | split("/") | last), value: .Value}]
      | if length == 0 then error("No SSM parameters found")
        elif (map(.key) | unique | length) != length then error("Duplicate environment variable names")
        else .[]
        end
      | if (.key | test("^[A-Za-z_][A-Za-z0-9_]*$"))
           and (.value | contains("\n") or contains("\r") or contains("\u0000") | not)
        then "\(.key)=\(.value)"
        else error("Invalid name or multiline value in SSM parameters")
        end
    ' > "$env_file"

if ! docker network inspect "$NETWORK_NAME" >/dev/null 2>&1; then
  docker network create --driver bridge "$NETWORK_NAME" >/dev/null
fi
if grep -Fxq 'REDIS_HOSTNAME=brain-cache-redis' "$env_file"; then
  if ! grep -Fxq 'REDIS_TLS=false' "$env_file" || ! grep -Fxq 'REDIS_PORT=6379' "$env_file" ||
     ! grep -Fxq 'REDIS_USERNAME=default' "$env_file"; then
    echo 'Local Redis expects REDIS_PORT=6379, REDIS_USERNAME=default and REDIS_TLS=false.' >&2
    exit 1
  fi
  if [[ $(sed -n 's/^REDIS_PASSWORD=//p' "$env_file" | docker exec -i brain-cache-redis sh -c \
    'IFS= read -r REDISCLI_AUTH && export REDISCLI_AUTH && redis-cli --user default PING') != PONG ]]; then
    echo 'Verify local Redis is running and its password matches before deploying.' >&2
    exit 1
  fi
fi

echo "Replacing container if it exists..."
if docker container inspect "$CONTAINER_NAME" >/dev/null 2>&1; then
  docker stop "$CONTAINER_NAME"
  docker rm "$CONTAINER_NAME"
fi

# run container
echo "Starting new container..."

docker run -d \
  --name "$CONTAINER_NAME" \
  --network "$NETWORK_NAME" \
  --restart unless-stopped \
  -p "$PORT_MAPPING" \
  --env-file "$env_file" \
  "$IMAGE_URI"

echo "Container started."
echo "Pruning unused Docker images..."
docker image prune -af
