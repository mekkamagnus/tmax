#!/bin/sh
# test.sh — the functional tests of the read-only replay (RFC-056 phase 1).
# Usage: sh adws/engine/test.sh        (needs `spago`; it compiles the sources and the tests)
# Every recording is synthetic or read from fixtures/issue-452.json: nothing is started, written or sent.
set -eu
cd "$(dirname "$0")"
spago test
