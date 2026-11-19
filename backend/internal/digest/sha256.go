package digest

import (
	"crypto/sha256"
	"encoding/hex"

	"github.com/gsytnik/gsytnik/backend/internal/assert"
)

func HexSHA256(s string) string {
	sum := sha256.Sum256([]byte(s))
	hexString := hex.EncodeToString(sum[:])
	assert.That(len(hexString) == 64, "sha256: hex string length is not 64")
	return hexString
}
