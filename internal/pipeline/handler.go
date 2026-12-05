package pipeline

import (
	"context"
	"os"
	"path/filepath"

	"go.mongodb.org/mongo-driver/v2/bson"

	"github.com/Hao-1337/media-microservice/internal/hash"
	"github.com/Hao-1337/media-microservice/internal/store"
)

// Handler is the port of bundleHandler: hash -> dedup -> bundle -> persist.
type Handler struct {
	dataFolder string
	store      *store.Store
}

func NewHandler(dataFolder string, st *store.Store) *Handler {
	return &Handler{dataFolder: dataFolder, store: st}
}

// Process returns the callback body {"type", "data"} on success. The temp file
// is always removed before returning.
func (h *Handler) Process(ctx context.Context, file, fileName, userId string) (map[string]any, error) {
	defer os.Remove(file)

	fileHash, err := hash.SHA256Hex(file)
	if err != nil {
		return nil, err
	}

	// Dedup: return existing media if this exact file was processed before.
	if exist, err := h.store.FindHashsum(ctx, fileHash); err == nil && exist != nil {
		typ, _ := exist["type"].(string)
		if typ == "" {
			typ = "other"
		}
		if existing, err := h.store.FindMedia(ctx, typ, fileHash); err == nil && existing != nil {
			delete(existing, "_id")
			return map[string]any{"type": typ, "data": existing}, nil
		}
	}

	res, err := Bundle(file, h.dataFolder)
	if err != nil {
		return nil, err
	}

	data := bson.M{
		"meta":             res.Meta,
		"userID":           userId,
		"file":             res.Name,
		"originalFileName": fileName,
		"hash":             fileHash,
	}
	if res.ThumbnailPath != "" {
		data["thumbnailFile"] = filepath.Base(res.ThumbnailPath)
	}

	if err := h.store.InsertMedia(ctx, res.Type, data); err != nil {
		return nil, err
	}
	if err := h.store.InsertHashsum(ctx, bson.M{"hashsum": fileHash, "type": res.Type}); err != nil {
		return nil, err
	}

	return map[string]any{"type": res.Type, "data": data}, nil
}
