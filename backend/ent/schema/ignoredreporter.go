package schema

import (
	"time"

	"entgo.io/ent"
	"entgo.io/ent/schema/edge"
	"entgo.io/ent/schema/field"
)

// IgnoredReporter holds the schema definition for the IgnoredReporter entity.
type IgnoredReporter struct {
	ent.Schema
}

// Fields of the IgnoredReporter.
func (IgnoredReporter) Fields() []ent.Field {
	return []ent.Field{
		field.Time("created_at").Default(time.Now).Immutable(),
	}
}

// Edges of the IgnoredReporter.
func (IgnoredReporter) Edges() []ent.Edge {
	return []ent.Edge{
		edge.From("account", Account.Type).Ref("ignored_reporter").Unique().Required(),
	}
}
