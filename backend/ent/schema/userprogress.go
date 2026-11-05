package schema

import (
	"time"

	"entgo.io/ent"
	"entgo.io/ent/schema/edge"
	"entgo.io/ent/schema/field"
)

// UserProgress holds the schema definition for the UserProgress entity.
type UserProgress struct {
	ent.Schema
}

// Fields of the UserProgress.
func (UserProgress) Fields() []ent.Field {
	return []ent.Field{
		field.Bytes("blob").Default([]byte{}),
		field.Int("codec_version").NonNegative().Default(1),
		field.Int("row_version").NonNegative().Default(0),
		field.Time("updated_at").
			Default(time.Now).
			UpdateDefault(time.Now),
	}
}

// Edges of the UserProgress.
func (UserProgress) Edges() []ent.Edge {
	return []ent.Edge{
		edge.From("account", Account.Type).Ref("progress").Unique().Required(),
	}
}
