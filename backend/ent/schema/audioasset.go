package schema

import (
	"entgo.io/ent"
	"entgo.io/ent/schema/field"
	"entgo.io/ent/schema/index"
)

// AudioAsset holds the schema definition for the AudioAsset entity.
type AudioAsset struct {
	ent.Schema
}

// Fields of the AudioAsset.
func (AudioAsset) Fields() []ent.Field {
	return []ent.Field{
		field.String("object_key").NotEmpty(),
		field.String("voice").NotEmpty(),
		field.String("source_text").NotEmpty(),
		field.String("text_hash").NotEmpty(),
		field.String("locale").NotEmpty(),
	}
}

func (AudioAsset) Indexes() []ent.Index {
	return []ent.Index{
		index.Fields("voice", "text_hash").Unique(),
	}
}
