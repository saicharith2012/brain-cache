#!/usr/bin/env bash
set +x
set -euo pipefail

network="brain-cache"
container="brain-cache-redis"
image="redis:8.8.5-alpine3.23"
config_dir="$HOME/.brain-cache/redis"
acl_file="$config_dir/users.acl"

umask 077
exec {deploy_lock_fd}>>"/tmp/brain-cache-deploy-$UID.lock"
flock "$deploy_lock_fd"

if ! IFS= read -r password || [[ ! "$password" =~ ^[a-fA-F0-9]{64}$ ]]; then
  echo 'Provide a 64-character hex Redis password on stdin.' >&2
  exit 1
fi
digest=$(printf '%s' "$password" | sha256sum)
unset password
acl="user default on #${digest%% *} ~* &* +@all"

install -d -m 0700 "$config_dir"
if [[ -f "$acl_file" ]]; then
  if [[ $(<"$acl_file") != "$acl" ]]; then
    echo 'The Redis ACL already exists with a different password.' >&2
    exit 1
  fi
else
  acl_temp=$(mktemp "$config_dir/users.XXXXXX")
  trap 'rm -f -- "$acl_temp"' EXIT
  printf '%s\n' "$acl" > "$acl_temp"
  # The Redis user can read the hash inside the container. The host directory is private.
  chmod 0644 "$acl_temp"
  mv "$acl_temp" "$acl_file"
fi

if ! docker network inspect "$network" >/dev/null 2>&1; then
  docker network create --driver bridge "$network" >/dev/null
fi

if docker container inspect "$container" >/dev/null 2>&1; then
  if [[ $(docker container inspect --format '{{.Config.Image}} {{.HostConfig.NetworkMode}} {{len .HostConfig.PortBindings}}' "$container") != "$image $network 0" ]]; then
    echo 'The existing Redis container does not match the expected image, network or port configuration.' >&2
    exit 1
  fi
  docker start "$container" >/dev/null
else
  docker pull "$image"
  docker run -d \
    --name "$container" \
    --network "$network" \
    --restart unless-stopped \
    --mount type=volume,source=brain-cache-redis-data,target=/data \
    --mount "type=bind,source=$acl_file,target=/users.acl,readonly" \
    "$image" redis-server \
    --bind 0.0.0.0 \
    --protected-mode yes \
    --aclfile /users.acl \
    --appendonly yes \
    --appendfsync everysec \
    --maxmemory 64mb \
    --maxmemory-policy noeviction
fi

echo 'Redis is configured on the brain-cache Docker network.'
