package main

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"strings"
	"time"
)

type authError struct {
	status  int
	message string
}

func (e *authError) Error() string { return e.message }

func streamKey(r *http.Request) (string, error) {
	header := strings.TrimSpace(r.Header.Get("Authorization"))
	if len(header) > 7 && strings.EqualFold(header[:7], "bearer ") {
		if key := strings.TrimSpace(header[7:]); key != "" {
			return key, nil
		}
	}
	return "", &authError{http.StatusUnauthorized, "send your stream key as a Bearer token"}
}

type authorizer struct {
	api    string
	client *http.Client
}

func newAuthorizer(api string) *authorizer {
	return &authorizer{api: strings.TrimRight(api, "/"), client: &http.Client{Timeout: 5 * time.Second}}
}

func (a *authorizer) authorize(ctx context.Context, key string) (string, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, a.api+"/ingest", nil)
	if err != nil {
		return "", err
	}
	req.Header.Set("Authorization", "Bearer "+key)

	res, err := a.client.Do(req)
	if err != nil {
		return "", &authError{http.StatusServiceUnavailable, "couldn't check the stream key, try again"}
	}
	defer res.Body.Close()

	var body struct {
		Error  string `json:"error"`
		Ingest struct {
			ID string `json:"id"`
		} `json:"ingest"`
	}
	_ = json.NewDecoder(io.LimitReader(res.Body, 1<<16)).Decode(&body)

	switch res.StatusCode {
	case http.StatusOK:
		if body.Ingest.ID == "" {
			return "", errors.New("the API didn't say whose key this is")
		}
		return body.Ingest.ID, nil
	case http.StatusUnauthorized:
		return "", &authError{http.StatusUnauthorized, "that stream key isn't valid"}
	case http.StatusForbidden:
		message := body.Error
		if message == "" {
			message = "that stream key can't be used"
		}
		return "", &authError{http.StatusForbidden, message}
	case http.StatusTooManyRequests:
		return "", &authError{http.StatusTooManyRequests, "too many attempts, wait a moment"}
	default:
		return "", &authError{http.StatusServiceUnavailable, "couldn't check the stream key, try again"}
	}
}
