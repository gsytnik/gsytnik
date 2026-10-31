package auth

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"time"

	"entgo.io/ent/dialect/sql"
	"github.com/gsytnik/gsytnik/backend/ent"
	"github.com/gsytnik/gsytnik/backend/ent/account"
	"github.com/gsytnik/gsytnik/backend/ent/session"
	"github.com/gsytnik/gsytnik/backend/internal/assert"
)

type EntSessionStore struct {
	client *ent.Client
}

func NewEntSessionStore(client *ent.Client) *EntSessionStore {
	return &EntSessionStore{client: client}
}

func hashSessionToken(token string) string {
	sum := sha256.Sum256([]byte(token))
	hash := hex.EncodeToString(sum[:])
	assert.That(hash != token, "hashSessionToken: hash equals token")
	return hash
}

func (store *EntSessionStore) Create(username string, ttl time.Duration) (token string, err error) {
	canonical, err := normalizeUsername(username)
	assert.That(err == nil && canonical == username, "Create: username must be canonical")
	assert.That(ttl > 0, "Create: ttl must be positive")

	ctx := context.Background()

	acc, err := store.client.Account.Query().
		Where(account.UsernameEQ(username)).
		Only(ctx)
	if err != nil {
		if ent.IsNotFound(err) {
			return "", ErrNotFound
		}
		return "", err
	}

	raw := make([]byte, 32)
	if _, err := rand.Read(raw); err != nil {
		return "", fmt.Errorf("generate random token: %w", err)
	}
	token = hex.EncodeToString(raw)
	assert.That(token != "", "Create: token is empty")

	_, err = store.client.Session.Create().
		SetTokenHash(hashSessionToken(token)).
		SetExpiresAt(time.Now().Add(ttl)).
		SetAccount(acc).
		Save(ctx)
	if err != nil {
		return "", err
	}

	extra, err := store.client.Session.Query().
		Where(session.HasAccountWith(account.IDEQ(acc.ID))).
		Order(session.ByCreatedAt(sql.OrderDesc())). // newest first
		Offset(MaxSessionsPerUser).                  // skip the N we keep
		All(ctx)
	if err != nil {
		return "", err
	}
	if len(extra) > 0 {
		ids := make([]int, len(extra))
		for i, s := range extra {
			ids[i] = s.ID
		}
		_, err = store.client.Session.Delete().Where(session.IDIn(ids...)).Exec(ctx)
		if err != nil {
			return "", err
		}
	}

	return token, nil
}

func (store *EntSessionStore) Restore(token string) (string, error) {
	if token == "" {
		return "", ErrSessionNotFound
	}

	ctx := context.Background()
	row, err := store.client.Session.Query().
		Where(session.TokenHashEQ(hashSessionToken(token))).
		WithAccount().
		Only(ctx)
	if err != nil {
		if ent.IsNotFound(err) {
			return "", ErrSessionNotFound
		}
		return "", err
	}

	if !time.Now().Before(row.ExpiresAt) {
		return "", ErrSessionNotFound
	}

	acc := row.Edges.Account
	assert.That(acc != nil, "Restore: session missing account edge")
	return acc.Username, nil
}

func (store *EntSessionStore) Delete(token string) error {
	if token == "" {
		return nil
	}

	ctx := context.Background()
	_, err := store.client.Session.Delete().
		Where(session.TokenHashEQ(hashSessionToken(token))).
		Exec(ctx)
	return err
}
