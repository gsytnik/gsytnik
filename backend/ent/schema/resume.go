package schema

import (
	"time"

	"entgo.io/ent"
	"entgo.io/ent/schema/field"
)

// Resume holds the schema definition for the Resume entity.
type Resume struct {
	ent.Schema
}

// Fields of the Resume.
func (Resume) Fields() []ent.Field {
	return []ent.Field{
		field.Time("updated_at").Default(time.Now).UpdateDefault(time.Now),
		field.Bytes("pdf_data").Default([]byte{}),
		field.String("cache_key").NotEmpty().Unique(),
	}
}

// Edges of the Resume.
func (Resume) Edges() []ent.Edge {
	return nil
}
