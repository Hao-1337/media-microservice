package config

import (
	"os"
	"strconv"
	"time"
)

// Config mirrors the environment contract of the original Node service so the
// docker-compose wiring stays unchanged (MEDIA_PORT, MONGO_*, USER, PASSWORD,
// DATABASE_NAME, PRIVATE_KEY, SPRINGBOOT_URL).
type Config struct {
	MediaPort        string
	DataFolder       string
	LogFilePath      string
	UploadTempFolder string
	SpringBootURL    string
	PrivateKey       string

	MongoHost     string
	MongoPort     string
	MongoUser     string
	MongoPassword string
	MongoDatabase string

	TempTTL       time.Duration
	MaxConcurrent int
}

func Load() *Config {
	return &Config{
		MediaPort:        env("MEDIA_PORT", "8096"),
		DataFolder:       env("DATA_FOLDER", "/static"),
		LogFilePath:      env("LOG_FILE", "/logs/ms-media-access.log"),
		UploadTempFolder: env("UPLOAD_TEMP_FOLDER", ".uploads"),
		SpringBootURL:    env("SPRINGBOOT_URL", "http://springboot:8080"),
		PrivateKey:       os.Getenv("PRIVATE_KEY"),

		MongoHost:     env("MONGO_HOST", os.Getenv("HOST")),
		MongoPort:     env("MONGO_PORT", os.Getenv("PORT")),
		MongoUser:     env("MONGO_USER", os.Getenv("USER")),
		MongoPassword: env("MONGO_PASSWORD", os.Getenv("PASSWORD")),
		MongoDatabase: os.Getenv("DATABASE_NAME"),

		TempTTL:       time.Duration(envInt("MEDIA_TEMP_TTL", 3600)) * time.Second,
		MaxConcurrent: envInt("MAX_CONCURRENT", 5),
	}
}

func env(key, def string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return def
}

func envInt(key string, def int) int {
	if v := os.Getenv(key); v != "" {
		if n, err := strconv.Atoi(v); err == nil {
			return n
		}
	}
	return def
}
