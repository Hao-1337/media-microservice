package probe

import (
	"encoding/json"
	"fmt"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"

	"go.mongodb.org/mongo-driver/v2/bson"
)

type VideoResult struct {
	Meta bson.M
	Size int64
}

type ImageResult struct {
	Meta bson.M
	Size int64
}

type GifResult struct {
	Meta bson.M
}

type AudioResult struct {
	Meta      bson.M
	SuperMeta bson.M
	Picture   []byte
	Size      int64
}

type stream struct {
	CodecType          string            `json:"codec_type"`
	CodecName          string            `json:"codec_name"`
	Width              int               `json:"width"`
	Height             int               `json:"height"`
	RFrameRate         string            `json:"r_frame_rate"`
	DisplayAspectRatio string            `json:"display_aspect_ratio"`
	Tags               map[string]string `json:"tags"`
	BitRate            string            `json:"bit_rate"`
	SampleRate         string            `json:"sample_rate"`
	BitsPerSample      int               `json:"bits_per_sample"`
	Channels           int               `json:"channels"`
}

type format struct {
	FormatName string            `json:"format_name"`
	Duration   string            `json:"duration"`
	BitRate    string            `json:"bit_rate"`
	Tags       map[string]string `json:"tags"`
}

type ffprobeOutput struct {
	Format  format   `json:"format"`
	Streams []stream `json:"streams"`
}

func ffprobe(path string) (*ffprobeOutput, error) {
	out, err := exec.Command("ffprobe", "-v", "quiet", "-print_format", "json", "-show_format", "-show_streams", path).Output()
	if err != nil {
		return nil, err
	}
	var p ffprobeOutput
	if err := json.Unmarshal(out, &p); err != nil {
		return nil, err
	}
	return &p, nil
}

func orUnknown(s string) string {
	if s == "" {
		return "unknown"
	}
	return s
}

func authorTag(tags map[string]string) string {
	if tags == nil {
		return ""
	}
	if v := tags["author"]; v != "" {
		return v
	}
	return tags["ARTIST"]
}

func parseFrameRate(s string) float64 {
	if s == "" {
		return 0
	}
	if strings.Contains(s, "/") {
		parts := strings.SplitN(s, "/", 2)
		num, _ := strconv.ParseFloat(parts[0], 64)
		den, _ := strconv.ParseFloat(parts[1], 64)
		if den != 0 {
			return num / den
		}
		return num
	}
	f, _ := strconv.ParseFloat(s, 64)
	return f
}

func gcdAspect(w, h int) string {
	g := gcd(w, h)
	if g == 0 {
		return "unknown"
	}
	return fmt.Sprintf("%d:%d", w/g, h/g)
}

func gcd(a, b int) int {
	for b != 0 {
		a, b = b, a%b
	}
	return a
}

func parseInt(s string) int {
	v, _ := strconv.Atoi(s)
	return v
}

func parseFloatOrZero(s string) float64 {
	v, _ := strconv.ParseFloat(s, 64)
	return v
}

func extUpper(path string) string {
	ext := strings.TrimPrefix(filepath.Ext(path), ".")
	if ext == "" {
		return "UNKNOWN"
	}
	return strings.ToUpper(ext)
}
