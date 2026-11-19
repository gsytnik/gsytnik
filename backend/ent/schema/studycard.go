package schema

import (
	"entgo.io/ent"
	"entgo.io/ent/schema/edge"
	"entgo.io/ent/schema/field"
	"entgo.io/ent/schema/index"
)

// StudyCard holds the schema definition for the StudyCard entity.
type StudyCard struct {
	ent.Schema
}

// Fields of the StudyCard.
func (StudyCard) Fields() []ent.Field {
	return []ent.Field{
		field.String("direction").NotEmpty(),
		field.String("front").NotEmpty(),
		field.String("back").NotEmpty(),
		field.String("sentence").Optional(),
		field.String("sentence_en").Optional(),
		field.String("gloss").Optional(),
		field.String("assist_en").Optional(),
		field.String("example").Optional(),
		field.Bool("example_reveal_only").Default(false),
		field.String("tts_text").Optional(),
		field.Strings("example_tts").Optional(),
		field.Strings("example_lemmas").Optional(),
	}
}

// Edges of the StudyCard.
func (StudyCard) Edges() []ent.Edge {
	return []ent.Edge{
		edge.From("item", CatalogueItem.Type).Ref("cards").Unique().Required(),
		edge.To("flags", CardFlag.Type),
		edge.To("verified_card", VerifiedCard.Type).Unique(),
	}
}

func (StudyCard) Indexes() []ent.Index {
	return []ent.Index{
		index.Fields("direction").Edges("item").Unique(),
	}
}
