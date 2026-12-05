package job

import (
	"context"
	"encoding/json"
	"log/slog"
	"os"
	"sync"
	"time"
)

type Status string

const (
	StatusQueue    Status = "queue"
	StatusPending  Status = "pending"
	StatusComplete Status = "complete"
	StatusError    Status = "error"
)

type Job struct {
	Status Status
	Result []byte
}

type ProcessFn func(ctx context.Context, file, fileName, userId string) (map[string]any, error)
type NotifyFn func(ctx context.Context, userId, postId, jobId string, processTime int64, body []byte) error

// Manager is a concurrency-bounded async job queue (max 5 by default),
// replacing job-manager.ts.
type Manager struct {
	max     int
	sem     chan struct{}
	mu      sync.Mutex
	jobs    map[string]*Job
	process ProcessFn
	notify  NotifyFn
}

func New(max int, process ProcessFn, notify NotifyFn) *Manager {
	if max <= 0 {
		max = 5
	}
	return &Manager{
		max:     max,
		sem:     make(chan struct{}, max),
		jobs:    make(map[string]*Job),
		process: process,
		notify:  notify,
	}
}

func (m *Manager) Enqueue(jobId, userId, postId, file, fileName string) {
	m.mu.Lock()
	m.jobs[jobId] = &Job{Status: StatusQueue}
	m.mu.Unlock()

	go func() {
		m.sem <- struct{}{}
		defer func() { <-m.sem }()

		m.setStatus(jobId, StatusPending)
		start := time.Now()

		var body map[string]any
		result, err := m.process(context.Background(), file, fileName, userId)
		if err != nil {
			body = map[string]any{"error": true, "message": err.Error()}
			m.setStatus(jobId, StatusError)
		} else {
			body = result
			m.setStatus(jobId, StatusComplete)
		}

		jsonBytes, err := json.Marshal(body)
		if err != nil {
			jsonBytes = []byte(`{"error":true,"message":"failed to serialize result"}`)
			m.setStatus(jobId, StatusError)
		}

		m.mu.Lock()
		if j, ok := m.jobs[jobId]; ok {
			j.Result = jsonBytes
		}
		m.mu.Unlock()

		processTime := time.Since(start).Milliseconds()
		if err := m.notifyWithRetry(userId, postId, jobId, processTime, jsonBytes); err != nil {
			slog.Error("backend notify failed", "job", jobId, "err", err)
		}

		_ = os.Remove(file)

		time.AfterFunc(5*time.Second, func() {
			m.mu.Lock()
			delete(m.jobs, jobId)
			m.mu.Unlock()
		})
	}()
}

func (m *Manager) setStatus(jobId string, s Status) {
	m.mu.Lock()
	if j, ok := m.jobs[jobId]; ok {
		j.Status = s
	}
	m.mu.Unlock()
}

func (m *Manager) notifyWithRetry(userId, postId, jobId string, processTime int64, body []byte) error {
	var last error
	for i := 0; i < 3; i++ {
		if err := m.notify(context.Background(), userId, postId, jobId, processTime, body); err == nil {
			return nil
		} else {
			last = err
		}
		time.Sleep(time.Duration(500*(i+1)) * time.Millisecond)
	}
	return last
}

func (m *Manager) Status(jobId string) (Status, bool) {
	m.mu.Lock()
	defer m.mu.Unlock()
	j, ok := m.jobs[jobId]
	if !ok {
		return "", false
	}
	return j.Status, true
}
