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
		field.String("day_key").Default(""), // UTC YYYY-MM-DD until account timezone exists
		field.Int("word_new_today").NonNegative().Default(0),
		field.Int("composition_new_today").NonNegative().Default(0),
		field.Int("inflection_new_today").NonNegative().Default(0),
		field.Time("updated_at").
			Default(time.Now).
			UpdateDefault(time.Now),
		field.Bool("course_intro_completed").Default(false),
	}
}

// Edges of the UserProgress.
func (UserProgress) Edges() []ent.Edge {
	return []ent.Edge{
		edge.From("account", Account.Type).Ref("progress").Unique().Required(),
	}
}
