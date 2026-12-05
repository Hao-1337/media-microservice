package probe

import (
	"fmt"
	"image/gif"
	"math"
	"os"

	"go.mongodb.org/mongo-driver/v2/bson"
)

// GifMeta decodes GIF metadata via image/gif (omggif replacement). LoopCount=0
// means "loop forever" and is stored as +Inf to match the TS behaviour.
func GifMeta(path string) (*GifResult, error) {
	st, err := os.Stat(path)
	if err != nil {
		return nil, err
	}
	f, err := os.Open(path)
	if err != nil {
		return nil, err
	}
	defer f.Close()

	g, err := gif.DecodeAll(f)
	if err != nil {
		return nil, fmt.Errorf("failed to parse GIF: %w", err)
	}

	frameDelays := make([]int, 0, len(g.Delay))
	totalDuration := 0.0
	for _, d := range g.Delay { // units of 1/100 s
		frameDelays = append(frameDelays, d*10) // -> ms
		totalDuration += float64(d) * 0.01      // -> s
	}

	loopCount := float64(g.LoopCount)
	if loopCount == 0 {
		loopCount = math.Inf(1)
	}

	colorDepth := 256
	if len(g.Image) > 0 && len(g.Image[0].Palette) > 0 {
		colorDepth = len(g.Image[0].Palette)
	}

	meta := bson.M{
		"width":           g.Config.Width,
		"height":          g.Config.Height,
		"frames":          len(g.Image),
		"duration":        totalDuration,
		"frameDelays":     frameDelays,
		"loopCount":       loopCount,
		"colorDepth":      int(math.Log2(float64(colorDepth))),
		"hasTransparency": gifHasTransparency(g),
		"modTime":         st.ModTime(),
		"creTime":         st.ModTime(),
		"size":            st.Size(),
	}

	return &GifResult{Meta: meta}, nil
}

func gifHasTransparency(g *gif.GIF) bool {
	for _, img := range g.Image {
		for _, c := range img.Palette {
			if _, _, _, a := c.RGBA(); a == 0 {
				return true
			}
		}
	}
	return false
}
