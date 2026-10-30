package auth

import (
	"context"

	"github.com/gsytnik/gsytnik/backend/ent"
	"github.com/gsytnik/gsytnik/backend/ent/account"
	"github.com/gsytnik/gsytnik/backend/internal/assert"
)

type EntAccountStore struct {
	client *ent.Client
}

func NewEntAccountStore(client *ent.Client) *EntAccountStore {
	return &EntAccountStore{client: client}
}

func (s *EntAccountStore) Create(accountRow Account) error {
	canonical, err := normalizeUsername(accountRow.Username)
	assert.That(err == nil && canonical == accountRow.Username, "Create: username must be canonical")

	ctx := context.Background()
	_, err = s.client.Account.Create().
		SetUsername(accountRow.Username).
		SetPasswordHash(accountRow.PasswordHash).
		SetRecoveryCodeHash(accountRow.RecoveryCodeHash).
		Save(ctx)
	if err != nil {
		if ent.IsConstraintError(err) {
			return ErrDuplicateUsername
		}
		return err
	}
	return nil
}


func (s *EntAccountStore) GetByUsername(username string) (Account, error) {

	canonical, err := normalizeUsername(username)
	assert.That(err == nil && canonical == username, "GetByUsername: username must be canonical")

	ctx := context.Background()
	row, err := s.client.Account.
		Query().
		Where(account.UsernameEQ(canonical)).
		Only(ctx)
	
	if err != nil {
		if ent.IsNotFound(err) {
			return Account{}, ErrNotFound
		}
		return Account{}, err
	}

	return Account{
		Username: row.Username,
		PasswordHash: row.PasswordHash,
		RecoveryCodeHash: row.RecoveryCodeHash,
	}, nil
}