package schema

import (
	"entgo.io/ent"
	"entgo.io/ent/schema/edge"
	"entgo.io/ent/schema/field"
)

const (
	SectionTypeWord        = "word"
	SectionTypeComposition = "composition"
	SectionTypeInflection  = "inflection"
)

// Section holds the schema definition for the Section entity.
type Section struct {
	ent.Schema
}

// Fields of the Section.
func (Section) Fields() []ent.Field {
	return []ent.Field{
		field.String("slug").NotEmpty().Unique(),
		field.String("title").NotEmpty(),
		field.Int("section_order"),
		field.Enum("kind").Values(SectionTypeWord, SectionTypeComposition, SectionTypeInflection).Optional(),
		field.String("intro").Optional(),
	}
}

// Edges of the Section.
func (Section) Edges() []ent.Edge {
	return []ent.Edge{
		edge.To("children", Section.Type),
		edge.From("parent", Section.Type).
			Ref("children").
			Unique(), // nil parent = top-level OK
		edge.To("items", CatalogueItem.Type),
	}
}
