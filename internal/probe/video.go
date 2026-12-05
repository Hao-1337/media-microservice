package probe

import (
	"fmt"
	"os"
	"strings"

	"go.mongodb.org/mongo-driver/v2/bson"
)

func VideoMeta(path string) (*VideoResult, error) {
	st, err := os.Stat(path)
	if err != nil {
		return nil, err
	}
	p, err := ffprobe(path)
	if err != nil {
		return nil, fmt.Errorf("failed to probe video: %w", err)
	}

	var vs *stream
	for i := range p.Streams {
		if p.Streams[i].CodecType == "video" {
			vs = &p.Streams[i]
			break
		}
	}
	if vs == nil {
		return nil, fmt.Errorf("no video stream found")
	}

	aspectRatio := "unknown"
	if vs.Width > 0 && vs.Height > 0 {
		if vs.DisplayAspectRatio != "" {
			aspectRatio = vs.DisplayAspectRatio
		} else {
			aspectRatio = gcdAspect(vs.Width, vs.Height)
		}
	}

	duration := p.Format.Duration
	if duration == "" {
		duration = "0"
	}

	meta := bson.M{
		"codec":       orUnknown(vs.CodecName),
		"duration":    duration, // stored as string (matches Mongoose schema)
		"fps":         parseFrameRate(vs.RFrameRate),
		"width":       vs.Width,
		"height":      vs.Height,
		"aspectRatio": aspectRatio,
		"modTime":     st.ModTime(),
		"creTime":     st.ModTime(),
	}
	if a := authorTag(p.Format.Tags); a != "" {
		meta["author"] = a
	}

	return &VideoResult{Meta: meta, Size: st.Size()}, nil
}

func ImageMeta(path string) (*ImageResult, error) {
	st, err := os.Stat(path)
	if err != nil {
		return nil, err
	}
	p, err := ffprobe(path)
	if err != nil {
		return nil, fmt.Errorf("failed to probe image: %w", err)
	}

	var is *stream
	for i := range p.Streams {
		if p.Streams[i].CodecType == "video" || p.Streams[i].CodecType == "image" {
			is = &p.Streams[i]
			break
		}
	}
	if is == nil {
		return nil, fmt.Errorf("no image stream found")
	}

	aspectRatio := "unknown"
	if is.Width > 0 && is.Height > 0 {
		if is.DisplayAspectRatio != "" {
			aspectRatio = is.DisplayAspectRatio
		} else {
			aspectRatio = gcdAspect(is.Width, is.Height)
		}
	}

	exif := map[string]string{}
	for k, v := range is.Tags {
		if k == strings.ToUpper(k) {
			exif[k] = v
		}
	}

	author := authorTag(p.Format.Tags)
	if author == "" {
		author = exif["ARTIST"]
	}

	meta := bson.M{
		"format":      orUnknown(p.Format.FormatName),
		"width":       is.Width,
		"height":      is.Height,
		"aspectRatio": aspectRatio,
		"modTime":     st.ModTime(),
		"creTime":     st.ModTime(),
	}
	if author != "" {
		meta["author"] = author
	}
	if len(exif) > 0 {
		meta["exif"] = exif
	}

	return &ImageResult{Meta: meta, Size: st.Size()}, nil
}
