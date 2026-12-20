package demo

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func echoHandler(req Request) (any, error) {
	if req.Method == "" {
		return nil, errors.New("no method")
	}
	return strings.ToUpper(req.Method), nil
}

func TestServeHTTPEchoes(t *testing.T) {
	server := New(echoHandler, logDiscarder())
	rec := httptest.NewRecorder()
	server.ServeHTTP(rec, httptest(http.MethodPost, `{"id":1,"method":"ping"}`))
	if rec.Code != http.StatusOK {
		t.Fatalf("status = %d, want 200", rec.Code)
	}
	if !strings.Contains(rec.Body.String(), "PING") {
		t.Fatalf("body = %q, want PING", rec.Body.String())
	}
}

func TestServeHTTPBadJSON(t *testing.T) {
	server := New(echoHandler, logDiscarder())
	rec := httptest.NewRecorder()
	server.ServeHTTP(rec, httptest(http.MethodPost, `{`))
	if rec.Code != http.StatusBadRequest {
		t.Fatalf("status = %d, want 400", rec.Code)
	}
}

func TestCountGrows(t *testing.T) {
	server := New(echoHandler, logDiscarder())
	for i := 0; i < 3; i++ {
		server.ServeHTTP(httptest.NewRecorder(), httptest(http.MethodPost, `{"id":1,"method":"x"}`))
	}
	if got := server.Count(); got != 3 {
		t.Fatalf("Count = %d, want 3", got)
	}
}

func TestAddr(t *testing.T) {
	server := New(nil, logDiscarder())
	if got := server.Addr(8080); got != "127.0.0.1:8080" {
		t.Fatalf("Addr = %q", got)
	}
}

func TestMethodMissingIsAnError(t *testing.T) {
	if _, err := echoHandler(Request{ID: 7}); err == nil {
		t.Fatal("want an error for a request without a method")
	}
}
