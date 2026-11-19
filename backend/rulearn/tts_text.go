package rulearn

import (
	"strings"
	"unicode"

	"golang.org/x/text/unicode/norm"

	"github.com/gsytnik/gsytnik/backend/internal/digest"
)

func NormalizeTTSText(s string) string {
	s = strings.TrimSpace(s)
	s = strings.Map(func(r rune) rune {
		if unicode.IsSpace(r) {
			return ' '
		}
		return r
	}, s)
	s = strings.Join(strings.Fields(s), " ")
	return norm.NFC.String(s)
}

func TextHash(s string) string {
	return digest.HexSHA256(NormalizeTTSText(s))
}
