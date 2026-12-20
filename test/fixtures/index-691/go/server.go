package demo

// Package demo serves a small JSON API.

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"strconv"
	"sync"
	"time"
)

// Request is one call of the API.
type Request struct {
	ID     int64
	Method string
	Params []string
}

// Response is the answer to a Request.
type Response struct {
	ID     int64
	Result string
	Error  string
}

// Handler answers one Request.
type Handler interface {
	Handle(Request) Response
}

// Server holds the state of the API.
type Server struct {
	mu       sync.Mutex
	handler  Handler
	logger   *log.Logger
	started  time.Time
	requests []Response
}

// ErrClosed is answered by a server that was closed.
var ErrClosed = errors.New("server is closed")

// New makes a Server that answers with handler.
func New(handler Handler, logger *log.Logger) *Server {
	var server Server

	server.handler = handler
	server.logger = logger
	return &server
}

// Addr returns the address the listener should take.
func (s *Server) Addr(port int) string {
	return "127.0.0.1:" + strconv.Itoa(port)
}

// Serve listens on addr.
func (s *Server) Serve(addr string) error {
	s.mu.Lock()
	s.started = time.Now()
	s.mu.Unlock()
	s.logger.Print("listening on " + addr)
	return http.ListenAndServe(addr, s)
}

// ServeHTTP answers one request.
func (s *Server) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	var req Request

	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, err.Error(), http.StatusBadRequest)
		return
	}
	resp := s.handler.Handle(req)
	s.remember(resp)
	w.Header().Set("Content-Type", "application/json")
	if err := json.NewEncoder(w).Encode(resp); err != nil {
		s.logger.Print("encode: " + err.Error())
	}
}

func (s *Server) remember(resp Response) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.requests = append(s.requests, resp)
}

// Count is the number of responses remembered.
func (s *Server) Count() int {
	s.mu.Lock()
	defer s.mu.Unlock()
	return len(s.requests)
}
