package backend

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"
)

// Client talks to the Spring backend's internal media routes.
type Client struct {
	base string
	key  []byte
	http *http.Client
}

func New(baseURL, privateKey string) *Client {
	return &Client{
		base: strings.TrimRight(baseURL, "/"),
		key:  []byte(privateKey),
		http: &http.Client{Timeout: 15 * time.Second},
	}
}

func (c *Client) hmacHex(data string) string {
	mac := hmac.New(sha256.New, c.key)
	mac.Write([]byte(data))
	return hex.EncodeToString(mac.Sum(nil))
}

// VerifyUploadToken validates the Spring-issued upload token:
// "userId:postId:exp:hmacHex('upload:' + userId:postId:exp)".
func (c *Client) VerifyUploadToken(token string) (userId, postId string, ok bool) {
	parts := strings.Split(token, ":")
	if len(parts) != 4 {
		return "", "", false
	}
	exp, err := strconv.ParseInt(parts[2], 10, 64)
	if err != nil || time.Now().Unix() > exp {
		return "", "", false
	}
	payload := parts[0] + ":" + parts[1] + ":" + parts[2]
	expected := c.hmacHex("upload:" + payload)
	if !hmac.Equal([]byte(parts[3]), []byte(expected)) {
		return "", "", false
	}
	return parts[0], parts[1], true
}

// NotifyDone posts the processing result back to Spring, signed with
// X-Media-Signature. It returns an error so the caller can retry on failure.
func (c *Client) NotifyDone(ctx context.Context, userId, postId, jobId string, processTime int64, body []byte) error {
	path := "/v1/backend-respone/done"
	query := fmt.Sprintf("jobId=%s&postId=%s&process-time=%d&userId=%s", jobId, postId, processTime, userId)
	sig := c.hmacHex("POST\n" + path + "\n" + query + "\n" + string(body))

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.base+path+"?"+query, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-Media-Signature", sig)

	resp, err := c.http.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("backend callback returned http %d", resp.StatusCode)
	}
	return nil
}
