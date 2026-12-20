// Command demo runs the JSON API.
package main

import (
	"context"
	"fmt"
	"os"
	"os/signal"
	"syscall"
	"time"

	"example.com/demo"
)

var version = "dev"

func main() {
	if len(os.Args) > 1 && os.Args[1] == "version" {
		fmt.Println("demo", version)
		return
	}
	cfg, err := loadConfig()
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(2)
	}
	if err := run(cfg); err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
}

func loadConfig() (demo.Config, error) {
	if len(os.Args) > 2 && os.Args[1] == "-config" {
		return demo.FromFile{Path: os.Args[2]}.Load()
	}
	return demo.FromEnv{}.Load()
}

func run(cfg demo.Config) error {
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()
	server := demo.New(handle, stderrLogger())
	server.SetTimeout(cfg.Timeout)
	return server.Serve(ctx, server.Addr(cfg.Port))
}
