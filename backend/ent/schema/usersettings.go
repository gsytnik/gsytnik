package schema

import (
	"entgo.io/ent"
	"entgo.io/ent/schema/edge"
	"entgo.io/ent/schema/field"
)

// UserSettings holds the schema definition for the UserSettings entity.
type UserSettings struct {
	ent.Schema
}

// Fields of the UserSettings.
func (UserSettings) Fields() []ent.Field {
	return []ent.Field{
		field.Int("word_cards_daily").NonNegative().Default(10),
		field.Int("composition_cards_daily").NonNegative().Default(10),
		field.Int("inflection_cards_daily").NonNegative().Default(10),
		field.Enum("voice").Values("male", "female").Default("male"),
	}
}

// Edges of the UserSettings.
func (UserSettings) Edges() []ent.Edge {
	return []ent.Edge{
		edge.From("account", Account.Type).Ref("settings").Unique().Required(),
	}
}
