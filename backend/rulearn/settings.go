package rulearn

import (
	"context"

	"github.com/gsytnik/gsytnik/backend/ent"
	"github.com/gsytnik/gsytnik/backend/ent/account"
	"github.com/gsytnik/gsytnik/backend/ent/usersettings"
)

// GetOrCreateSettings returns the account's settings row, creating defaults if missing.
func GetOrCreateSettings(ctx context.Context, client *ent.Client, accountID int) (*ent.UserSettings, error) {
	row, err := client.UserSettings.Query().
		Where(usersettings.HasAccountWith(account.IDEQ(accountID))).
		Only(ctx)
	if ent.IsNotFound(err) {
		row, err = client.UserSettings.Create().
			SetAccountID(accountID).
			Save(ctx)
		if ent.IsConstraintError(err) {
			row, err = client.UserSettings.Query().
				Where(usersettings.HasAccountWith(account.IDEQ(accountID))).
				Only(ctx)
		}
	}
	return row, err
}
