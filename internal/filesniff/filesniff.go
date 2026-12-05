package filesniff

import (
	"mime"
	"net/http"
	"os"
	"path/filepath"
)

// DetectMIME first sniffs magic bytes, then falls back to the file extension,
// then to application/octet-stream (mirrors file-type + mime-types.lookup).
func DetectMIME(path string) string {
	f, err := os.Open(path)
	if err != nil {
		return "application/octet-stream"
	}
	defer f.Close()

	buf := make([]byte, 512)
	n, _ := f.Read(buf)

	ct := http.DetectContentType(buf[:n])
	if ct == "application/octet-stream" {
		if byExt := mime.TypeByExtension(filepath.Ext(path)); byExt != "" {
			return byExt
		}
	}
	return ct
}

// IsIllegalFileType rejects Windows (MZ) and Unix (ELF) executables.
func IsIllegalFileType(path string) bool {
	f, err := os.Open(path)
	if err != nil {
		return false
	}
	defer f.Close()

	buf := make([]byte, 4)
	n, _ := f.Read(buf)

	if n >= 2 && buf[0] == 0x4d && buf[1] == 0x5a {
		return true
	}
	if n >= 4 && buf[0] == 0x7f && buf[1] == 0x45 && buf[2] == 0x4c && buf[3] == 0x46 {
		return true
	}
	return false
}
