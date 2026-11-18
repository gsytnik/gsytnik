package rulearn

import "testing"

func TestTTSVoiceID(t *testing.T) {
	t.Parallel()
	cases := []struct {
		in, want string
	}{
		{"male", TTSVoiceRex},
		{"female", TTSVoiceCeleste},
		{"", TTSVoiceRex},
		{"other", TTSVoiceRex},
	}
	for _, tc := range cases {
		if got := TTSVoiceID(tc.in); got != tc.want {
			t.Fatalf("TTSVoiceID(%q)=%q want %q", tc.in, got, tc.want)
		}
	}
}
