package schema

import (
	"entgo.io/ent"
	"entgo.io/ent/dialect/entsql"
	"entgo.io/ent/schema/edge"
	"entgo.io/ent/schema/field"
)

// Account holds the schema definition for the Account entity.
type Account struct {
	ent.Schema
}

// Fields of the Account.
func (Account) Fields() []ent.Field {
	return []ent.Field{
		field.String("username").NotEmpty().Unique().MaxLen(32),
		field.String("password_hash").NotEmpty(),
		field.String("recovery_code_hash").NotEmpty(),
	}
}

// Edges of the Account.
func (Account) Edges() []ent.Edge {
	return []ent.Edge{
		edge.To("sessions", Session.Type).
			Annotations(entsql.OnDelete(entsql.Cascade)),
		edge.To("settings", UserSettings.Type).Unique().
			Annotations(entsql.OnDelete(entsql.Cascade)),
		edge.To("progress", UserProgress.Type).Unique().
			Annotations(entsql.OnDelete(entsql.Cascade)),
		edge.To("flags", CardFlag.Type).
			Annotations(entsql.OnDelete(entsql.Cascade)),
		edge.To("ignored_reporter", IgnoredReporter.Type).Unique().
			Annotations(entsql.OnDelete(entsql.Cascade)),
	}
}
