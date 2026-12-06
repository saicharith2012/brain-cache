# Self-host Braincache Redis on EC2

Use the same EC2 account as the app deploy workflows. Check `df -h /var/lib/containerd` and `docker system df` before pulling images. The production Redis container has its own data volume and uses the `brain-cache` Docker bridge without publishing port `6379`.

## Prepare Redis

Generate a 32-byte random password represented as 64 hex characters and keep it in your password manager. Copy `scripts/deploy/provision-redis.sh` to the deploy user's home directory on EC2, then enter the password without echoing it to the terminal.

```bash
read -rs -p 'Redis password: ' redis_password
printf '\n'
printf '%s\n' "$redis_password" | bash "$HOME/provision-redis.sh"
unset redis_password
```

Check authentication before switching either app. The first command should return `NOAUTH`. The second should return `PONG` after you supply the same password.

```bash
docker exec brain-cache-redis redis-cli PING
read -rs -p 'Redis password: ' redis_password
printf '\n'
printf '%s\n' "$redis_password" | docker exec -i brain-cache-redis sh -c \
  'IFS= read -r REDISCLI_AUTH; export REDISCLI_AUTH; redis-cli PING'
unset redis_password
docker port brain-cache-redis
```

`docker port` should return no mappings. A named volume, `brain-cache-redis-data`, holds the append-only log across container restarts.

## Switch both applications

Schedule the cutover before merging the deployment changes because pushes to `master` can start both GitHub Actions workflows. Stop the existing web container first to block new submissions, then stop the existing worker. Set the following under **both** `/brain-cache/prod/web/` and `/brain-cache/prod/worker/` in Systems Manager Parameter Store. Enter `REDIS_PASSWORD` as a `SecureString`.

| Setting          | Value                                |
| ---------------- | ------------------------------------ |
| `REDIS_HOSTNAME` | `brain-cache-redis`                  |
| `REDIS_PORT`     | `6379`                               |
| `REDIS_USERNAME` | `default`                            |
| `REDIS_PASSWORD` | The password used to provision Redis |
| `REDIS_TLS`      | `false`                              |

Deploy both updated containers and save a small note. Confirm it reaches `ready`, retrieve it in chat, then delete it and confirm its vectors are gone. Check RAM and disk during a representative PDF ingestion. If either container fails validation, pause new writes before changing endpoints again and keep the Redis data volume intact.

## Recover saved memories

To enable automatic recovery, set `INGESTION_RECOVERY_FROM` in the ingestion worker environment to the rollout timestamp in ISO 8601 format with a timezone. Use the time from which saves are eligible for automatic recovery. The worker checks for eligible pending memories every 30 seconds and queues ones without an existing job or owned vectors. Leave the setting empty to use manual recovery.

The recovery command reads pending and processing records from Postgres. It checks Qdrant for existing vectors and reports records with unverified sources or existing vectors for review. The dry run does not connect to Redis. The apply command submits eligible records only to `brain-cache-redis` and uses the same stable job IDs as the web app.

```bash
docker exec brain-cache-ingestion-worker node dist/recover-ingestion.js
docker exec brain-cache-ingestion-worker node dist/recover-ingestion.js --apply
```

Review the reported content IDs after the worker has run. Owners can also select **Reload memory** on a saved memory that is unavailable in chat. This procedure leaves the existing hosted Redis queues in place.
