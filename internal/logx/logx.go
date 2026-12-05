package logx

import (
	"io"
	"log/slog"
	"os"
)

// Init wires a text logger that writes to stderr and (best-effort) a log file.
func Init(logFile string) {
	w := io.Writer(os.Stderr)
	if logFile != "" {
		if f, err := os.OpenFile(logFile, os.O_CREATE|os.O_WRONLY|os.O_APPEND, 0o644); err == nil {
			w = io.MultiWriter(os.Stderr, f)
		}
	}
	slog.SetDefault(slog.New(slog.NewTextHandler(w, &slog.HandlerOptions{
		Level: slog.LevelDebug,
	})))
}
