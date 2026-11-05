package schema

import (
	"time"

	"entgo.io/ent"
	"entgo.io/ent/schema/edge"
	"entgo.io/ent/schema/field"
)

// VerifiedCard holds the schema definition for the VerifiedCard entity.
type VerifiedCard struct {
	ent.Schema
}

// Fields of the VerifiedCard.
func (VerifiedCard) Fields() []ent.Field {
	return []ent.Field{
		field.Time("created_at").Default(time.Now).Immutable(),
	}
}

// Edges of the VerifiedCard.
func (VerifiedCard) Edges() []ent.Edge {
	return []ent.Edge{
		edge.From("card", StudyCard.Type).Ref("verified_card").Unique().Required(),
	}
}
