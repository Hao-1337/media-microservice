package pipeline

import (
	"math"
	"os"
	"path/filepath"
	"strings"

	"go.mongodb.org/mongo-driver/v2/bson"

	"github.com/Hao-1337/media-microservice/internal/convert"
	"github.com/Hao-1337/media-microservice/internal/filesniff"
	"github.com/Hao-1337/media-microservice/internal/probe"
)

type IllegalFileError struct {
	Path string
}

func (e IllegalFileError) Error() string { return "illegal file type: " + e.Path }

type BundleResult struct {
	Name          string
	Path          string
	ThumbnailPath string
	Meta          bson.M
	Type          string
}

// Bundle mirrors mediaBundler: detect -> probe -> (convert|copy) -> thumbnail.
// It never deletes the input; the caller owns temp-file cleanup.
func Bundle(filePath, outputDir string) (*BundleResult, error) {
	mimeType := filesniff.DetectMIME(filePath)

	thumbnailFolder := filepath.Join(outputDir, "thumbnails")
	gifFolder := filepath.Join(outputDir, "gifs")
	videoFolder := filepath.Join(outputDir, "videos")
	pictureFolder := filepath.Join(outputDir, "pictures")
	otherFolder := filepath.Join(outputDir, "others")
	audioFolder := filepath.Join(outputDir, "audios")

	for _, d := range []string{thumbnailFolder, videoFolder, gifFolder, pictureFolder, otherFolder, audioFolder} {
		_ = os.MkdirAll(d, 0o755)
	}

	ext := filepath.Ext(filePath)
	baseName := strings.TrimSuffix(filepath.Base(filePath), ext)
	hashName := sha256String(baseName + nowString())

	switch {
	case strings.HasPrefix(mimeType, "video/"):
		meta, err := probe.VideoMeta(filePath)
		if err != nil {
			return nil, err
		}

		filename := hashName + ext
		videoPath := filepath.Join(videoFolder, filename)
		thumbnailPath := filepath.Join(thumbnailFolder, hashName+".png")

		if err := thumbnailForDuration(filePath, thumbnailPath, meta.Meta, meta.Meta["duration"]); err != nil {
			return nil, err
		}

		if mimeType != "video/mp4" && meta.Size <= 32*1024*1024 {
			filename = hashName + ".mp4"
			videoPath = filepath.Join(videoFolder, filename)
			if err := convert.MP4(filePath, videoPath); err != nil {
				return nil, err
			}
			_ = os.Chtimes(videoPath, meta.Meta["creTime"].(timestamp), meta.Meta["modTime"].(timestamp))
		} else {
			if err := copyFile(filePath, videoPath); err != nil {
				return nil, err
			}
		}

		return &BundleResult{Name: filename, Path: videoPath, ThumbnailPath: thumbnailPath, Meta: meta.Meta, Type: "video"}, nil

	case mimeType == "image/gif":
		meta, err := probe.GifMeta(filePath)
		if err != nil {
			return nil, err
		}

		gifPath := filepath.Join(gifFolder, hashName+".gif")
		thumbnailPath := filepath.Join(thumbnailFolder, hashName+".png")

		if err := convert.VideoThumbnail(filePath, thumbnailPath, 0); err != nil {
			return nil, err
		}
		if err := copyFile(filePath, gifPath); err != nil {
			return nil, err
		}

		return &BundleResult{Name: hashName + ".gif", Path: gifPath, ThumbnailPath: thumbnailPath, Meta: meta.Meta, Type: "gif"}, nil

	case strings.HasPrefix(mimeType, "image/"):
		meta, err := probe.ImageMeta(filePath)
		if err != nil {
			return nil, err
		}

		filename := hashName + ext
		imagePath := filepath.Join(pictureFolder, filename)

		if mimeType != "image/jpeg" && meta.Size <= 8*1024*1024 {
			pngName := hashName + ".png"
			pngPath := filepath.Join(pictureFolder, pngName)
			if err := convert.PNG(filePath, pngPath); err == nil {
				filename = pngName
				imagePath = pngPath
				_ = os.Chtimes(imagePath, meta.Meta["creTime"].(timestamp), meta.Meta["modTime"].(timestamp))
			} else {
				// Unsupported image codec (AVIF/HEIC, ...): keep original bytes.
				if err := copyFile(filePath, imagePath); err != nil {
					return nil, err
				}
			}
		} else {
			if err := copyFile(filePath, imagePath); err != nil {
				return nil, err
			}
		}

		return &BundleResult{Name: filename, Path: imagePath, Meta: meta.Meta, Type: "image"}, nil

	case strings.HasPrefix(mimeType, "audio/"):
		meta, err := probe.AudioMeta(filePath)
		if err != nil {
			return nil, err
		}

		filename := hashName + ext
		audioPath := filepath.Join(audioFolder, filename)

		// NOTE: the original condition used the invalid mime "video/mp3", which
		// is never true, so effectively all audio <= 8MB was transcoded to mp3.
		if meta.Size <= 8*1024*1024 {
			filename = hashName + ".mp3"
			audioPath = filepath.Join(audioFolder, filename)
			if err := convert.MP3(filePath, audioPath); err != nil {
				return nil, err
			}
			_ = os.Chtimes(audioPath, meta.Meta["creTime"].(timestamp), meta.Meta["modTime"].(timestamp))
		} else {
			if err := copyFile(filePath, audioPath); err != nil {
				return nil, err
			}
		}

		thumbnailPath, err := audioThumbnail(meta, thumbnailFolder, hashName)
		if err != nil {
			return nil, err
		}

		return &BundleResult{Name: filename, Path: audioPath, ThumbnailPath: thumbnailPath, Meta: meta.Meta, Type: "audio"}, nil
	}

	if filesniff.IsIllegalFileType(filePath) {
		return nil, IllegalFileError{Path: filePath}
	}

	st, err := os.Stat(filePath)
	if err != nil {
		return nil, err
	}

	finalPath := filepath.Join(otherFolder, hashName+ext)
	if err := copyFile(filePath, finalPath); err != nil {
		return nil, err
	}

	meta := bson.M{
		"modTime": st.ModTime(),
		"creTime": st.ModTime(),
	}

	return &BundleResult{Name: hashName + ext, Path: finalPath, Meta: meta, Type: "other"}, nil
}

func thumbnailForDuration(file, out string, meta bson.M, duration any) error {
	frameTime := math.Ceil(asFloat(meta["fps"]))
	target := frameTime
	if target > asFloat(duration) {
		target = 0
	}
	return convert.VideoThumbnail(file, out, target)
}
