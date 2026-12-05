package convert

import (
	"bytes"
	"fmt"
	"image"
	"image/jpeg"
	"image/png"
	"os"
	"os/exec"

	_ "golang.org/x/image/bmp"
	_ "golang.org/x/image/tiff"
	_ "golang.org/x/image/webp"
	_ "image/gif"
)

// MP4 transcodes to H.264/AAC mp4 (libx264 + libmp3lame).
func MP4(input, output string) error {
	return run("ffmpeg", "-y", "-i", input, "-c:v", "libx264", "-c:a", "libmp3lame", "-f", "mp4", output)
}

// MP3 transcodes audio to libmp3lame mp3.
func MP3(input, output string) error {
	return run("ffmpeg", "-y", "-i", input, "-c:a", "libmp3lame", "-f", "mp3", output)
}

// VideoThumbnail extracts a single frame (fast-seek) from a video/gif.
func VideoThumbnail(input, output string, seekSeconds float64) error {
	return run("ffmpeg", "-y", "-ss", fmt.Sprintf("%.3f", seekSeconds), "-i", input, "-frames:v", "1", output)
}

// PNG decodes any supported image and writes a PNG (sharp replacement).
func PNG(input, output string) error {
	f, err := os.Open(input)
	if err != nil {
		return err
	}
	defer f.Close()

	img, _, err := image.Decode(f)
	if err != nil {
		return err
	}

	out, err := os.Create(output)
	if err != nil {
		return err
	}
	defer out.Close()

	return png.Encode(out, img)
}

// JPEGFromBytes decodes image bytes and writes a JPEG (used for embedded cover art).
func JPEGFromBytes(data []byte, output string) error {
	img, _, err := image.Decode(bytes.NewReader(data))
	if err != nil {
		return err
	}
	out, err := os.Create(output)
	if err != nil {
		return err
	}
	defer out.Close()
	return jpeg.Encode(out, img, nil)
}

func run(name string, args ...string) error {
	cmd := exec.Command(name, args...)
	return cmd.Run()
}
