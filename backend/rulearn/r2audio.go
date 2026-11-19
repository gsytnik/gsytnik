package rulearn

import (
	"context"
	"fmt"
	"net/url"
	"os"
	"strings"
	"time"

	"github.com/gsytnik/gsytnik/backend/internal/assert"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/credentials"
	"github.com/aws/aws-sdk-go-v2/service/s3"
)

const (
	envR2Endpoint  = "RULEARN_R2_AUDIO_BUCKET_ENDPOINT"
	envR2AccessKey = "RULEARN_R2_AUDIO_ACCESS_KEY_ID"
	envR2SecretKey = "RULEARN_R2_AUDIO_SECRET_ACCESS_KEY"
	envR2Bucket    = "RULEARN_R2_AUDIO_BUCKET_NAME"

	defaultPresignTTL = 15 * time.Minute
)

// R2Audio signs short-lived GET URLs for private audio objects in Cloudflare R2.
type R2Audio struct {
	bucket  string
	presign *s3.PresignClient
}

// NewR2AudioFromEnv builds an R2Audio client from RULEARN_R2_AUDIO_* environment variables.
func NewR2AudioFromEnv(ctx context.Context) (*R2Audio, error) {
	endpoint := strings.TrimSpace(os.Getenv(envR2Endpoint))
	accessKey := strings.TrimSpace(os.Getenv(envR2AccessKey))
	secretKey := strings.TrimSpace(os.Getenv(envR2SecretKey))
	bucket := strings.TrimSpace(os.Getenv(envR2Bucket))
	if endpoint == "" || accessKey == "" || secretKey == "" || bucket == "" {
		return nil, fmt.Errorf("rulearn: missing R2 audio env (endpoint, access key, secret, bucket)")
	}

	baseEndpoint, err := r2BaseEndpoint(endpoint)
	if err != nil {
		return nil, err
	}

	cfg, err := config.LoadDefaultConfig(ctx,
		config.WithRegion("auto"),
		config.WithCredentialsProvider(credentials.NewStaticCredentialsProvider(accessKey, secretKey, "")),
	)
	if err != nil {
		return nil, fmt.Errorf("rulearn: load R2 config: %w", err)
	}

	client := s3.NewFromConfig(cfg, func(o *s3.Options) {
		o.BaseEndpoint = aws.String(baseEndpoint)
		o.UsePathStyle = true
	})

	return &R2Audio{
		bucket:  bucket,
		presign: s3.NewPresignClient(client),
	}, nil
}

// PresignGet returns a temporary HTTPS URL for objectKey.
func (a *R2Audio) PresignGet(ctx context.Context, objectKey string, ttl time.Duration) (string, error) {
	if a == nil || a.presign == nil {
		return "", fmt.Errorf("rulearn: R2 audio client is nil")
	}
	if objectKey == "" {
		return "", fmt.Errorf("rulearn: empty object key")
	}
	if ttl <= 0 {
		ttl = defaultPresignTTL
	}

	out, err := a.presign.PresignGetObject(ctx, &s3.GetObjectInput{
		Bucket: aws.String(a.bucket),
		Key:    aws.String(objectKey),
	}, s3.WithPresignExpires(ttl))
	if err != nil {
		return "", fmt.Errorf("rulearn: presign get %q: %w", objectKey, err)
	}
	assert.That(out.URL != "", "r2audio: presigned URL is empty")
	return out.URL, nil
}

// r2BaseEndpoint keeps scheme+host and drops a trailing bucket path if present in env.
func r2BaseEndpoint(raw string) (string, error) {
	u, err := url.Parse(raw)
	if err != nil {
		return "", fmt.Errorf("rulearn: parse R2 endpoint: %w", err)
	}
	if u.Scheme == "" || u.Host == "" {
		return "", fmt.Errorf("rulearn: invalid R2 endpoint %q", raw)
	}
	return u.Scheme + "://" + u.Host, nil
}
