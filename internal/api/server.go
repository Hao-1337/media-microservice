package api

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"github.com/Hao-1337/media-microservice/internal/backend"
	"github.com/Hao-1337/media-microservice/internal/config"
	"github.com/Hao-1337/media-microservice/internal/job"
)

type Server struct {
	cfg            *config.Config
	manager        *job.Manager
	backend        *backend.Client
	allowedOrigins map[string]struct{}
}

func New(cfg *config.Config, mgr *job.Manager, bc *backend.Client) *Server {
	origins := os.Getenv("CORS_ALLOWED_ORIGINS")
	if origins == "" {
		origins = "https://hao1337.com,http://localhost:3000,http://localhost:5173"
	}
	allowed := map[string]struct{}{}
	for _, o := range strings.Split(origins, ",") {
		if o = strings.TrimSpace(o); o != "" {
			allowed[o] = struct{}{}
		}
	}
	return &Server{cfg: cfg, manager: mgr, backend: bc, allowedOrigins: allowed}
}

func (s *Server) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("POST /upload", s.upload)
	mux.HandleFunc("GET /status/{jobId}", s.status)
	mux.HandleFunc("/", s.catchAll)
	return s.cors(mux)
}

func (s *Server) upload(w http.ResponseWriter, r *http.Request) {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<30) // 1 GiB cap (mirrors multer limits)
	if err := r.ParseMultipartForm(1 << 20); err != nil {
		writeJSON(w, 406, map[string]any{"error": "Invalid multipart upload"})
		return
	}

	file, header, err := r.FormFile("file")
	if err != nil {
		writeJSON(w, 406, map[string]any{"error": "No file uploaded"})
		return
	}
	defer file.Close()

	userId, postId, ok := s.backend.VerifyUploadToken(r.FormValue("uploadToken"))
	if !ok {
		writeJSON(w, 401, map[string]any{"error": "Not a valid request, direct upload to this route is protected!"})
		return
	}

	originalFileName := r.FormValue("originalFileName")
	if originalFileName == "" {
		originalFileName = header.Filename
	}

	ext := filepath.Ext(originalFileName)
	tempName := fmt.Sprintf("temp_%d%s", time.Now().UnixNano(), ext)
	tempPath := filepath.Join(s.cfg.UploadTempFolder, tempName)

	if err := os.MkdirAll(s.cfg.UploadTempFolder, 0o755); err != nil {
		writeJSON(w, 500, map[string]any{"error": "failed to create upload dir"})
		return
	}

	dst, err := os.Create(tempPath)
	if err != nil {
		writeJSON(w, 500, map[string]any{"error": "failed to store upload"})
		return
	}
	if _, err := io.Copy(dst, file); err != nil {
		_ = dst.Close()
		_ = os.Remove(tempPath)
		writeJSON(w, 500, map[string]any{"error": "failed to store upload"})
		return
	}
	_ = dst.Close()

	jobId := s.jobID(tempName)
	s.manager.Enqueue(jobId, userId, postId, tempPath, originalFileName)

	writeJSON(w, 200, map[string]any{"message": "File process started!", "filename": originalFileName, "jobId": jobId})
}

func (s *Server) jobID(tempName string) string {
	mac := hmac.New(sha256.New, []byte(s.cfg.PrivateKey))
	mac.Write([]byte(tempName))
	return hex.EncodeToString(mac.Sum(nil))
}

func (s *Server) status(w http.ResponseWriter, r *http.Request) {
	jobId := r.PathValue("jobId")
	st, ok := s.manager.Status(jobId)
	if !ok {
		writeJSON(w, 404, map[string]any{"error": "Job not found"})
		return
	}
	writeJSON(w, 200, map[string]any{"jobId": jobId, "status": st})
}

func (s *Server) catchAll(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, 403, map[string]any{"error": "REST API, HOW YOU CAN GET THERE"})
}

func (s *Server) cors(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if origin := r.Header.Get("Origin"); origin != "" {
			if _, ok := s.allowedOrigins[origin]; ok {
				w.Header().Set("Access-Control-Allow-Origin", origin)
				w.Header().Set("Access-Control-Allow-Credentials", "true")
				w.Header().Set("Vary", "Origin")
			}
		}
		if r.Method == http.MethodOptions {
			w.Header().Set("Access-Control-Allow-Methods", "POST, PUT, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}
