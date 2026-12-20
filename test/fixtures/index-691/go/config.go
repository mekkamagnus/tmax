package demo

// Config is what the program reads at start.

import (
	"os"
	"strconv"
	"strings"
	"time"
)

// DefaultPort is used when PORT is not set.
const DefaultPort = 8080

// Timeout of one request.
const Timeout = 5 * time.Second

// Source says where a value came from.
type Source int

// Config is what the program reads at start.
type Config struct {
	Port    int
	Timeout time.Duration
	Quiet   bool
	Source  Source
}

// Loader reads a Config from somewhere.
type Loader interface {
	Load() error
}

// ConfigError says which key was wrong.
type ConfigError struct {
	Key   string
	Value string
}

func newError(key string, value string) *ConfigError {
	var e ConfigError

	e.Key = key
	e.Value = value
	return &e
}

func (e *ConfigError) Error() string {
	return "config: " + e.Key + " has a bad value: " + e.Value
}

// FromEnv reads the environment.
type FromEnv struct {
	Config
}

// Load implements Loader.
func (e *FromEnv) Load() error {
	var cfg Config

	cfg.Port = DefaultPort
	cfg.Timeout = Timeout
	cfg.Source = SourceEnv
	if raw, ok := os.LookupEnv("PORT"); ok {
		port, err := strconv.Atoi(raw)
		if err != nil || port < 1 || port > 65535 {
			return newError("PORT", raw)
		}
		cfg.Port = port
	}
	_, cfg.Quiet = os.LookupEnv("QUIET")
	e.Config = cfg
	return nil
}

// FromFile reads "key=value" lines.
type FromFile struct {
	Config
	Path string
}

// Load implements Loader.
func (f *FromFile) Load() error {
	var cfg Config

	cfg.Port = DefaultPort
	cfg.Timeout = Timeout
	cfg.Source = SourceFile
	data, err := os.ReadFile(f.Path)
	if err != nil {
		return err
	}
	for _, line := range strings.Split(string(data), "\n") {
		line = strings.TrimSpace(line)
		if len(line) == 0 || strings.HasPrefix(line, "#") {
			continue
		}
		parts := strings.SplitN(line, "=", 2)
		if len(parts) != 2 {
			return newError(line, "")
		}
		if err := f.set(&cfg, parts[0], parts[1]); err != nil {
			return err
		}
	}
	f.Config = cfg
	return nil
}

func (f *FromFile) set(cfg *Config, key string, value string) error {
	switch key {
	case "port":
		port, err := strconv.Atoi(value)
		if err != nil {
			return newError(key, value)
		}
		cfg.Port = port
	case "quiet":
		cfg.Quiet = value == "true"
	default:
		return newError(key, value)
	}
	return nil
}
