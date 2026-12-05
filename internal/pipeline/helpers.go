package pipeline

import (
	"crypto/sha256"
	"encoding/hex"
	"io"
	"os"
	"path/filepath"
	"strconv"
	"time"

	"github.com/Hao-1337/media-microservice/assets"
	"github.com/Hao-1337/media-microservice/internal/convert"
	"github.com/Hao-1337/media-microservice/internal/probe"
)

// timestamp is a type alias used to type-assert bson date values.
type timestamp = time.Time

func sha256String(s string) string {
	h := sha256.Sum256([]byte(s))
	return hex.EncodeToString(h[:])
}

func nowString() string {
	return strconv.FormatInt(time.Now().UnixNano(), 10)
}

func copyFile(src, dst string) error {
	in, err := os.Open(src)
	if err != nil {
		return err
	}
	defer in.Close()

	out, err := os.Create(dst)
	if err != nil {
		return err
	}
	defer out.Close()

	_, err = io.Copy(out, in)
	return err
}

func asFloat(v any) float64 {
	switch t := v.(type) {
	case string:
		f, _ := strconv.ParseFloat(t, 64)
		return f
	case float64:
		return t
	case int:
		return float64(t)
	case int64:
		return float64(t)
	default:
		return 0
	}
}

// audioThumbnail writes embedded cover art (as JPEG) or returns the shared
// fallback logo, mirroring generator/audio-thumbnail.ts.
func audioThumbnail(audio *probe.AudioResult, thumbFolder, hashName string) (string, error) {
	fallback := filepath.Join(thumbFolder, "file-noise-icon-text-logo-thumbnail.jpeg")
	if audio.Picture == nil {
		return writeFallback(fallback)
	}

	out := filepath.Join(thumbFolder, hashName+".jpg") // original wrote .mp4; fixed
	if err := convert.JPEGFromBytes(audio.Picture, out); err != nil {
		return writeFallback(fallback)
	}
	return out, nil
}

func writeFallback(path string) (string, error) {
	if _, err := os.Stat(path); os.IsNotExist(err) {
		if err := os.WriteFile(path, assets.FallbackThumbnail, 0o644); err != nil {
			return "", err
		}
	}
	return path, nil
}
