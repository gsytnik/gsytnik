package schema

import (
	"time"

	"entgo.io/ent"
	"entgo.io/ent/schema/edge"
	"entgo.io/ent/schema/field"
	"entgo.io/ent/schema/index"
)

// CardFlag holds the schema definition for the CardFlag entity.
type CardFlag struct {
	ent.Schema
}

// Fields of the CardFlag.
func (CardFlag) Fields() []ent.Field {
	return []ent.Field{
		field.Time("created_at").Default(time.Now).Immutable(),
		field.Time("updated_at").
			Default(time.Now).
			UpdateDefault(time.Now),
		field.Int("card_id"),
		field.Int("account_id"),
		field.Enum("category").
			Values("text", "audio", "other"),
		field.String("note").
			Optional().
			Nillable().
			MaxLen(150),
	}
}

// Edges of the CardFlag.
func (CardFlag) Edges() []ent.Edge {
	return []ent.Edge{
		edge.From("card", StudyCard.Type).
			Field("card_id").
			Ref("flags").
			Unique().
			Required(),
		edge.From("account", Account.Type).
			Field("account_id").
			Ref("flags").
			Unique().
			Required(),
	}
}

func (CardFlag) Indexes() []ent.Index {
	return []ent.Index{
		index.Fields("card_id", "account_id").Unique(),
	}
}
