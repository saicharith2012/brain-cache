import dotenv from "dotenv";

dotenv.config();

export const awsS3BucketName = process.env.AWS_S3_BUCKET_NAME
export const awsRegion = process.env.AWS_REGION
export const awsAccessKeyId = process.env.AWS_ACCESS_KEY_ID
export const awsSecretAccessKey = process.env.AWS_SECRET_ACCESS_KEY
export const googleGenaiApiKey = process.env.GOOGLE_API_KEY
export const qdrantUrl = process.env.QDRANT_URL
export const qdrantCollectionName = process.env.QDRANT_COLLECTION_NAME
export const embeddingModel = process.env.EMBEDDING_MODEL
export const supadataApiKey = process.env.SUPADATA_API_KEY
export const ingestionRecoveryFrom = process.env.INGESTION_RECOVERY_FROM;
export const redisUsername = process.env.REDIS_USERNAME
export const redisPassword = process.env.REDIS_PASSWORD
export const redisHostname = process.env.REDIS_HOSTNAME
export const redisPort = Number(process.env.REDIS_PORT)
export const redisTls = process.env.REDIS_TLS === "true"

export const redisConnection = {
  username: redisUsername || undefined,
  password: redisPassword || undefined,
  host: redisHostname,
  port: redisPort,
  tls: redisTls ? {} : undefined,
};
