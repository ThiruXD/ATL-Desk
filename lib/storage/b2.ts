import { AwsClient } from "aws4fetch"

interface B2Config {
  endpoint: string
  region: string
  bucket: string
  keyId: string
  applicationKey: string
}

function getB2Config(): B2Config {
  const endpoint = process.env.B2_ENDPOINT
  const region = process.env.B2_REGION ?? "us-west-004"
  const bucket = process.env.B2_BUCKET
  const keyId = process.env.B2_KEY_ID
  const applicationKey = process.env.B2_APPLICATION_KEY

  if (!endpoint || !bucket || !keyId || !applicationKey) {
    throw new Error(
      "Missing Backblaze B2 environment variables (B2_ENDPOINT, B2_BUCKET, B2_KEY_ID, B2_APPLICATION_KEY)."
    )
  }

  return { endpoint, region, bucket, keyId, applicationKey }
}

function createB2Client(config: B2Config) {
  return new AwsClient({
    accessKeyId: config.keyId,
    secretAccessKey: config.applicationKey,
    service: "s3",
    region: config.region,
  })
}

function buildObjectUrl(config: B2Config, key: string): string {
  const normalizedEndpoint = config.endpoint.replace(/\/+$/, "")
  const normalizedKey = key.replace(/^\/+/, "")
  return `${normalizedEndpoint}/${config.bucket}/${normalizedKey}`
}

/**
 * Uploads an export artifact (CSV, XLSX, or PDF) to Backblaze B2 via S3-compatible API.
 */
export async function uploadToB2(params: {
  key: string
  body: string | Uint8Array | ArrayBuffer
  contentType: string
}): Promise<{ key: string; url: string }> {
  const config = getB2Config()
  const client = createB2Client(config)
  const url = buildObjectUrl(config, params.key)

  const response = await client.fetch(url, {
    method: "PUT",
    headers: {
      "Content-Type": params.contentType,
    },
    body: params.body as BodyInit,
  })

  if (!response.ok) {
    const errorText = await response.text()
    throw new Error(`Backblaze B2 upload failed (${response.status}): ${errorText}`)
  }

  return { key: params.key, url }
}

/**
 * Generates a short-lived presigned GET URL for downloading a backed-up export from Backblaze B2.
 */
export async function getB2SignedDownloadUrl(params: {
  key: string
  expiresInSeconds?: number
}): Promise<string> {
  const config = getB2Config()
  const client = createB2Client(config)
  const expires = params.expiresInSeconds ?? 300
  const target = new URL(buildObjectUrl(config, params.key))
  target.searchParams.set("X-Amz-Expires", String(expires))

  const signed = await client.sign(target.toString(), {
    method: "GET",
    aws: { signQuery: true },
  })

  return signed.url
}

/**
 * Deletes an object from Backblaze B2 by key.
 */
export async function deleteFromB2(key: string): Promise<void> {
  const config = getB2Config()
  const client = createB2Client(config)
  const url = buildObjectUrl(config, key)

  const response = await client.fetch(url, { method: "DELETE" })
  if (!response.ok && response.status !== 404) {
    const errorText = await response.text()
    throw new Error(`Backblaze B2 delete failed (${response.status}): ${errorText}`)
  }
}
