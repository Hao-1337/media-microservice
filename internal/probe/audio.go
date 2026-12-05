package probe

import (
	"os"

	"github.com/dhowden/tag"
	"go.mongodb.org/mongo-driver/v2/bson"
)

func AudioMeta(path string) (*AudioResult, error) {
	st, err := os.Stat(path)
	if err != nil {
		return nil, err
	}
	p, err := ffprobe(path)
	if err != nil {
		return nil, err
	}

	var as *stream
	for i := range p.Streams {
		if p.Streams[i].CodecType == "audio" {
			as = &p.Streams[i]
			break
		}
	}

	codec := "UNKNOWN"
	if as != nil {
		codec = orUnknown(as.CodecName)
	}

	meta := bson.M{
		"type":     extUpper(path),
		"codec":    codec,
		"duration": parseFloatOrZero(p.Format.Duration),
		"size":     st.Size(),
		"modTime":  st.ModTime(),
		"creTime":  st.ModTime(),
	}
	if as != nil {
		if as.BitRate != "" {
			meta["bitrate"] = parseInt(as.BitRate)
		}
		if as.SampleRate != "" {
			meta["sampleRate"] = parseInt(as.SampleRate)
		}
		if as.BitsPerSample != 0 {
			meta["bitsPerSample"] = as.BitsPerSample
		}
		if as.Channels != 0 {
			meta["channels"] = as.Channels
		}
	}

	supermeta := bson.M{}
	var picture []byte

	if f, err := os.Open(path); err == nil {
		if m, err := tag.ReadFrom(f); err == nil {
			if v := m.Title(); v != "" {
				supermeta["title"] = v
			}
			if v := m.Artist(); v != "" {
				supermeta["artist"] = v
			}
			if v := m.Album(); v != "" {
				supermeta["album"] = v
			}
			if v := m.Year(); v != 0 {
				supermeta["year"] = v
			}
			if no, of := m.Track(); no != 0 || of != 0 {
				supermeta["track"] = bson.M{"no": no, "of": of}
			}
			if v := m.Genre(); v != "" {
				supermeta["genre"] = []string{v}
			}
			if pic := m.Picture(); pic != nil {
				picture = pic.Data
			}
		}
		_ = f.Close()
	}

	return &AudioResult{Meta: meta, SuperMeta: supermeta, Picture: picture, Size: st.Size()}, nil
}
