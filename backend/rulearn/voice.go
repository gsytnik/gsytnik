package rulearn

const (
	TTSVoiceRex     = "rex"
	TTSVoiceCeleste = "celeste"
)

func TTSVoiceID(settingsVoice string) string {
	switch settingsVoice {
	case "female":
		return TTSVoiceCeleste
	default:
		return TTSVoiceRex
	}
}
