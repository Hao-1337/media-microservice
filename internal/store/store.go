package store

import (
	"context"
	"errors"
	"time"

	"go.mongodb.org/mongo-driver/v2/bson"
	"go.mongodb.org/mongo-driver/v2/mongo"
	"go.mongodb.org/mongo-driver/v2/mongo/options"
)

// Store is a thin wrapper over the media collections. Collection and field
// names are kept byte-identical to the Node/Mongoose service because the Java
// backend (and frontend SSR) read these documents directly.
type Store struct {
	client *mongo.Client
	db     *mongo.Database
}

func Connect(ctx context.Context, uri, username, password, dbName string) (*Store, error) {
	opts := options.Client().
		ApplyURI(uri).
		SetServerSelectionTimeout(5 * time.Second).
		SetConnectTimeout(5 * time.Second)
	if username != "" {
		opts.SetAuth(options.Credential{Username: username, Password: password, AuthSource: "admin"})
	}

	client, err := mongo.Connect(opts)
	if err != nil {
		return nil, err
	}
	if err := client.Ping(ctx, nil); err != nil {
		return nil, err
	}

	s := &Store{client: client, db: client.Database(dbName)}
	if err := s.ensureIndexes(ctx); err != nil {
		return nil, err
	}
	return s, nil
}

func (s *Store) Disconnect(ctx context.Context) {
	_ = s.client.Disconnect(ctx)
}

func (s *Store) ensureIndexes(ctx context.Context) error {
	_, err := s.db.Collection("hashsums").Indexes().CreateOne(ctx, mongo.IndexModel{
		Keys:    bson.D{{Key: "hashsum", Value: 1}},
		Options: options.Index().SetUnique(true),
	})
	return err
}

// collectionForType maps the bundle type to the Mongo collection name.
func collectionForType(typ string) string {
	switch typ {
	case "video":
		return "videos"
	case "image":
		return "images"
	case "gif":
		return "gifs"
	case "audio":
		return "audios"
	default:
		return "anies"
	}
}

func (s *Store) InsertMedia(ctx context.Context, typ string, doc bson.M) error {
	_, err := s.db.Collection(collectionForType(typ)).InsertOne(ctx, doc)
	return err
}

func (s *Store) InsertHashsum(ctx context.Context, doc bson.M) error {
	_, err := s.db.Collection("hashsums").InsertOne(ctx, doc)
	return err
}

// FindHashsum returns the hashsum document for a digest, or nil if absent.
func (s *Store) FindHashsum(ctx context.Context, hashsum string) (bson.M, error) {
	var m bson.M
	err := s.db.Collection("hashsums").FindOne(ctx, bson.M{"hashsum": hashsum}).Decode(&m)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return m, nil
}

// FindMedia returns the media document for a hash in the given type collection.
func (s *Store) FindMedia(ctx context.Context, typ, hash string) (bson.M, error) {
	var m bson.M
	err := s.db.Collection(collectionForType(typ)).FindOne(ctx, bson.M{"hash": hash}).Decode(&m)
	if errors.Is(err, mongo.ErrNoDocuments) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return m, nil
}
