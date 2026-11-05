package schema

import (
	"entgo.io/ent"
	"entgo.io/ent/schema/edge"
	"entgo.io/ent/schema/field"
	"entgo.io/ent/schema/index"
)

// CatalogueItem holds the schema definition for the CatalogueItem entity.
type CatalogueItem struct {
	ent.Schema
}

// Fields of the CatalogueItem.
func (CatalogueItem) Fields() []ent.Field {
	return []ent.Field{
		field.String("kind").NotEmpty(),
		field.String("slug").NotEmpty(),
		field.Int("item_order"),
		field.JSON("payload", map[string]any{}).Optional(),
	}
}

// Edges of the CatalogueItem.
func (CatalogueItem) Edges() []ent.Edge {
	return []ent.Edge{
		edge.From("section", Section.Type).
			Ref("items").
			Unique().
			Required(),
		edge.To("cards", StudyCard.Type),
	}
}

func (CatalogueItem) Indexes() []ent.Index {
	return []ent.Index{
		index.Fields("slug").
			Edges("section").
			Unique(),
	}
}
