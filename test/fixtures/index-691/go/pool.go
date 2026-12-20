package pool

// Package pool is a bounded pool of workers.

import (
	"sync"
)

// Task is one unit of work.
type Task func() error

// Pool keeps the tasks given until they are run.
type Pool struct {
	tasks   []Task
	wg      sync.WaitGroup
	workers int
	closed  bool
	mu      sync.Mutex
}

// New makes a pool with n workers.
func New(n int) *Pool {
	var p Pool

	p.workers = n
	return &p
}

// Submit hands a task to the pool.
func (p *Pool) Submit(task Task) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if p.closed {
		return
	}
	p.tasks = append(p.tasks, task)
}

// Run gives every task to a worker and waits for the last one.
func (p *Pool) Run() {
	p.mu.Lock()
	p.closed = true
	p.mu.Unlock()
	for _, task := range p.tasks {
		p.wg.Add(1)
		p.worker(task)
	}
	p.wg.Wait()
}

func (p *Pool) worker(task Task) {
	defer p.wg.Done()
	if err := task(); err != nil {
		return
	}
}

// Workers is the number of workers of the pool.
func (p *Pool) Workers() int {
	p.mu.Lock()
	defer p.mu.Unlock()
	return p.workers
}
