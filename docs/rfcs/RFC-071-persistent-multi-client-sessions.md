# RFC-071 — Persistent multi-client editing sessions

**Status:** Proposed, 2026-12-31. The design, command names, defaults and release order are open for review. No implementation is included.

## 1. The experience we want

I leave Tmax on my laptop halfway through a change. On my phone I open the same session. I see an agent working on the row engine, follow its cursor, then scroll back to study a function. The agent keeps working. I return to the laptop and find my selection where I left it, even though the agent inserted lines above it. When Wi-Fi drops, nobody else's window moves. When I reconnect, I can tell which edits went through.

**Share the work by default. Share a view by choice. Transfer control only with consent.**

Three problems are distinct. Remote access gets a client to the daemon. Session mobility lets a client resume work after leaving. Collaborative editing lets several clients work at once. This RFC starts with the last two over the existing local socket. A second terminal on one machine must benefit before we build any network service.

### What happened with T3 Connect

A phone needed Tailscale even on home Wi-Fi because the hosts listened only on tailnet addresses. Later, both hosts reported approval while the relay could not reach its required loopback origin. A Pi also sent replies to a local peer through the VPN. Each failure looked like “can't connect” from the phone.

Two lessons apply to Tmax. A route is temporary and cannot identify an editor or a person. And approval, transport reachability, attachment and a usable view are separate facts. A successful connection is demonstrated by a client receiving the right editor state and acknowledging it.

## 2. Starting point

- [ADR-0058](../adrs/ADR-0058-frame-based-daemon-client.md) established independent frames over shared buffers and a T-Lisp runtime. The [server](../../src/server/server.ts) copies frame state into and out of a shared editor. Audit the interval between those copies, especially across asynchronous commands.
- [Frame RPC handlers](../../src/server/rpc/handlers/frames.ts) already expose clients, frames, capture and render state. [ADR-0142](../adrs/ADR-0142-frame-event-reducer.md) records client observations. Extend those facilities for presence.
- Under [ADR-0296](../adrs/ADR-0296-client-reconnect-ladder.md), disconnect deletes the frame. The [client](../../src/client/reconnect.ts) retries for 30 seconds with capped backoff. It attaches a new frame and does not queue keys during the interruption. Keep the bounded retry and input discipline. Change what the client can recover.
- [ADR-0335](../adrs/ADR-0335-the-frame-of-a-client.md) records failures in key ordering, visible rows and terminal size. Test these through real clients of different sizes.
- This extends [RFC-025](RFC-025-daemon-client-protocol-hardening.md), [RFC-042](RFC-042-agent-aware-workspaces.md) and the proposed read-only access, cancellation and explicit call context in [RFC-047](RFC-047-daemon-as-agent-control-surface.md). It does not approve their undecided provisions.

## 3. Five lifetimes

| Object | Owns | Ends when |
|---|---|---|
| Daemon | Buffer pool, interpreter, configuration, mutation order and access checks | Process exits |
| Session | Named working context, workspace references, retained frames and activity references | Explicit close or daemon exit in the first release |
| Frame | Logical view, windows, selected buffer, cursor, marks, scroll, mode and interaction state | Explicit close, retention expiry or session close |
| Client | Authenticated device or agent identity, acting for a user with a bounded grant | Revocation or identity expiry |
| Connection | One authenticated transport, subscriptions and pending deliveries | Disconnect, timeout or replacement |

A session groups work across existing [workspaces](../adrs/ADR-0195-workspace-shell-project.md). A workspace still determines project context. A frame owns its window arrangement. Two frames in one session may select different workspaces. Sessions sharing one daemon can reference the same buffer. A session name provides no security isolation. Use separate daemons for mutually untrusted runtimes.

One client may own several frames. Each frame has at most one controller at a time. Observers and followers get their own frames. A client can attach from another device under the same user only through an authenticated grant. A label, IP address, PID or frame ID alone confers no authority.

### State boundaries

| Shared by the daemon | Private to a frame | Visible to authorized peers |
|---|---|---|
| Buffer text, revision, modified state, file identity, shared configuration | Selected window, point, selection, viewport, dimensions, mode, pending key sequence, prompt, completion, command feedback | Display label, activity, permitted buffer name and position, attachment and follow state |

Classify registers, kill rings, search history, clipboard, workspace variables and T-Lisp globals before exposing them remotely. Keep sensitive interactive state private by default. Do not clone the interpreter per frame.

## 4. Joining and leaving

| Action | Result |
|---|---|
| Attach | Create a fresh independent frame in a named session. |
| Resume | Reclaim a retained frame at its current logical position after checking ownership. |
| Observe | Navigate an authorized read-only view independently. |
| Follow | Track another frame's buffer and point with a local viewport. Moving independently ends following. |
| Take over | Request exclusive control of a specific frame. The current controller accepts or declines. |

Follow does not mirror keystrokes, prompts, clipboard or terminal pixels. Fit the target point to the follower's own width, wraps and height. Preserve the follower's prior view for return. Pause on a hidden buffer, target departure or loss of permission. Reject cycles. A follower cannot type into the target.

A handoff names the source, recipient and frame. Ask the current controller in its own frame, expire unanswered requests and deny by default. On acceptance, finish or cancel the current command at a safe boundary, invalidate the old controller's generation and issue a new one atomically. The previous client can observe only if authorized. A disconnected controller cannot silently consent. Its owner may explicitly recover a detached frame after fresh authentication. Never transfer an unanswered destructive confirmation.

### Disconnect policy

1. Explicit detach or socket loss releases the connection and retains the opted-in frame. Record the last acknowledged input and buffer revisions. Clear incomplete key chords and secrets. Cancel interactive prompts with an explanation, including unanswered save or overwrite questions. Resume in normal mode with the selection preserved where valid.
2. Keep the last picture visibly stale. Escape or q cancels retries. Discard other input with feedback. Never replay raw keystrokes. A retry timeout ends automatic retries, not the session.
3. Resume checks the daemon instance, session, frame, client grant and controller generation. Rotate the resume credential. Reject competing stale connections, including a late disconnect from a previous generation. If recovery fails, offer a new attachment and explain what was lost.
4. Keep named frames until explicitly closed in the first local release. Bound anonymous retained frames by count and idle time. Expire only view state and release subscriptions. Never let view expiry discard unsaved text or terminate an independent job. List retained frames and warn before closing a session with unsaved work or running jobs.

| Interruption | Initial guarantee |
|---|---|
| Client exit or Wi-Fi loss | Same live daemon, retained frame and shared edits survive. |
| All clients leave | Named session remains available. Existing explicit daemon shutdown policy still applies. |
| Daemon restart | Detect a new daemon instance. Invalidate old attachments and report unavailable state. |
| Host reboot | Only already durable data is guaranteed. |

A later recovery proposal may checkpoint layouts, file identities, revisions and unsaved text with explicit storage, privacy and recovery policies. Never restore authorization from a layout file or assume a process survived reboot.

## 5. Sharing a buffer safely

**One daemon assigns the order of committed edits.** Serialize each mutation against a buffer revision. Preserve each controller's input order. Carry session, frame, client, generation and request identity through asynchronous work. A command that yields must revalidate its context before committing. Never hold a global editor lock while waiting for a person. Route results, prompts, errors and cancellations to the originating frame.

For example, A selects a word on line 500 at revision 40. B inserts 100 lines above it. At revision 41, A's selection follows the word to line 600. If B deletes that word, collapse the selection to the surviving boundary and flag a pending replacement as stale. Do not replace the next word by accident.

- **Relative positions.** Use editor markers or transform positions through committed changes. Specify affinity for insertions at an anchor. Translate cursors, marks, viewport anchors, pending ranges and detached frames. Test multiline edits and Unicode boundaries.
- **Conflicts.** Revalidate old ranges against the current revision. Initially reject stale mutations and return the current revision for review. Automatically transform disjoint operations only after defining and testing the rule. Recheck external file changes separately before saving.
- **Selective undo.** Record the originating actor, frame and command transaction. Undo the requesting actor's last eligible transaction, preserving intervening edits by others. If the inverse overlaps a dependent edit, show a conflict and leave the text unchanged. Apply the same rule to redo. Keep today's single-user behavior until this is safe.
- **Delivery.** Acknowledge input only after its outcome is known. Deduplicate retried operation IDs within a bounded history. If a reply was lost and the result has expired, report an unknown outcome and refresh. Never repeat a save, shell command or agent invocation automatically.
- **Synchronization.** Send a revisioned snapshot first. Stream ordered changes to subscribed frames. On a gap, use retained deltas or a fresh snapshot. Subscribe at the snapshot revision so edits during transfer cannot vanish. Coalesce obsolete paints for a slow phone. Bound queues and resynchronize slow clients without blocking writers.

Until position handling and undo are safe, allow one writer per shared buffer with additional readers. Keep simultaneous editing of different buffers possible. Do not silently change legacy clients' undo semantics.

## 6. Interaction and protocol

Proposed CLI examples, deliberately distinct from existing commands:

```sh
tmax session create development
tmax session list
tmax attach development
tmax attach development --readonly
tmax resume development --frame laptop
tmax detach
```

An ambiguous detach must ask for a frame. In the editor, expose the same operations through T-Lisp commands and M-x. Keep transport, ordering and access enforcement in TypeScript. Implement navigation, keymaps, prompts and presentation in T-Lisp.

```text
*Clients*   development
CLIENT      FRAME     BUFFER             LINE   MODE     ACTIVITY
MacBook     laptop    editor.ts           600   normal   editing
iPhone      phone     editor.ts            36   normal   observing
Claude      rows      commands.tlisp       87   insert   working
Codex       review    README.md            12   normal   detached
```

Proposed list actions: Enter inspects, a attaches independently, o observes, f follows, t requests control and q leaves the list. Show the last activity time for detached frames. Keep location sharing optional. Filter rows and metadata before serialization. Show the active route and last synchronization result in a details view. Record grant, revoke, handoff, disconnect and recovery events in the existing daemon diagnostics without recording credentials or prompt text.

### Proposed JSON-RPC contract

Negotiate support at connection time. Preserve legacy connect-frame and its short-lived semantics. Keep the local Unix socket as the default. The following names describe proposed operations.

| Operation | Required behavior |
|---|---|
| session/list, create, close | Scope results and authority to the caller. Check for unsaved work and affected clients. |
| frame/attach, detach, resume | Return logical frame ID, controller generation, daemon instance and initial state. Return resume credentials only to the controller. |
| frame/observe, follow, unfollow | Create or update a view subscription without granting control. |
| control/request, accept, decline | Bind a time-limited request to both identities and the current generation. |
| clients/list, presence/changed | Return a filtered snapshot and deltas. Remove stale presence after heartbeat expiry. |
| input/submit, operation/status | Include frame, generation, sequence and operation ID. Reject stale controllers and duplicate effects. |
| buffer/subscribe, changed, resync | Carry buffer identity and revisions. A range mutation also supplies its expected revision. |

A successful resume might look like this, omitting credentials and display payloads:

```text
phone → daemon   resume development / phone, last revision 40
daemon → phone   resumed, generation 8, revision 43, snapshot required
daemon → phone   snapshot 43, then change 43 → 44
phone → daemon   applied 44
old connection   input generation 7 → rejected: stale controller
```

Expose distinct errors for unsupported protocol, expired frame, authentication required, forbidden action, stale generation, revision conflict and unavailable route. Do not disclose the existence of private sessions to unauthorized callers.

## 7. Access, transport and diagnosis

Keep local editing independent of accounts, the internet and third-party services. Start remote access with a scoped, authenticated SSH bridge to the local socket. Forwarding an unrestricted socket gives the remote client the full trust of a local operator. Do not advertise that as read-only access.

| Grant | Permitted effects |
|---|---|
| Observe | Read explicitly shared content and navigate a private view. |
| Edit | Mutate allowed buffers through approved editing operations. |
| Save | Write allowed files after file identity and conflict checks. |
| Execute | Evaluate arbitrary T-Lisp, run commands or send process input. Treat as full runtime trust. |
| Manage | Invite or revoke clients, change grants, recover control and close sessions. |

Check effects in the daemon for every RPC, including indirect paths through key bindings, macros, hooks, file visits, captures and agent commands. Observers get a small navigation allowlist. A read-only flag in the UI cannot protect an unrestricted evaluator. If arbitrary configuration can turn an edit into execution, restrict that client to observation or isolate the runtime. Agents start with their own frame and the least authority needed. Revoke live subscriptions and pending control requests immediately when a grant changes.

For future remote clients, pair each device separately with a short-lived, single-use invitation. Bind grants to the authenticated daemon and client, rotate credentials on recovery, support revocation and encrypt remote traffic end to end. Do not trust a device because it shares a LAN. No public listener by default. No custom cryptography. A relay should carry encrypted traffic without receiving editor credentials or plaintext buffers.

### Route selection and roaming

Try the local socket on the host. For remote clients, try permitted direct routes such as SSH, authenticated LAN or a private overlay, then an optional relay. Prefer a recently successful route, bound each attempt and avoid waiting for a dead route when another works. Verify the same daemon identity before switching. A route change must not create another writer. Keep the old route until the replacement has synchronized where possible.

Expose each stage separately in a proposed `tmax doctor` and the client details view:

| Check | Example failure and remedy |
|---|---|
| Local origin | Daemon alive but the bridge cannot reach its local endpoint. Check the socket or loopback binding. |
| Discovery and route | Host found but the return path crosses the wrong interface. Test the selected route from the client. |
| Enrollment | Invitation approved but the relay has not linked. Report both states and the last error. |
| Authentication and grants | Device linked but permission to view this session was revoked. Request a new grant. |
| Attachment | Connection healthy but the frame expired. Offer a fresh frame. |
| Synchronization | Attached but missing revisions. Request a snapshot and report the last acknowledged revision. |

A healthy relay alone does not prove that a phone can open the intended buffer. Test with the VPN disabled, then with Wi-Fi disabled, using a real remote client before claiming either route works.

## 8. Alternatives and prior art

| Field | What carries over | Where the analogy ends |
|---|---|---|
| Terminal multiplexers and editors | [tmux](https://man.openbsd.org/tmux) supplies attachment, detach and read-only clients. [Emacs window point](https://www.gnu.org/software/emacs/manual/html_node/elisp/Window-Point.html) explains independent positions in one buffer. | Mirroring a terminal grid cannot give a phone independent wrapping, selection and navigation. |
| Collaborative documents | [CodeMirror](https://codemirror.net/examples/collab/) orders updates at a central authority. Yjs separates [presence](https://docs.yjs.dev/getting-started/adding-awareness), [relative positions](https://docs.yjs.dev/api/relative-positions) and [selective undo](https://docs.yjs.dev/api/undo-manager). | One live daemon can serialize writes. Offline replicas, CRDTs and automatic reconciliation across independent daemons are outside this proposal. These are design references, not dependencies. |
| Remote terminals and development tools | [Mosh](https://mosh.org/) demonstrates roaming and state synchronization. [T3 Code](https://github.com/pingdotgg/t3code/blob/main/docs/user/remote-access.md) separates a host from its available routes. | Tmax can restore semantic editor state rather than a screen image. It must still work without a cloud account. |

Rejected starting points include one shared cursor, a separate editor process per viewer, retaining a dead socket as the identity of a frame, and building a relay before proving local isolation. None resolves both independent navigation and continuity. Automatic agent placement, repository replication, cross-machine process migration and a mobile application design are separate projects.

## 9. Delivery and acceptance

Each phase should be usable independently. Gate new behavior behind negotiated support. Keep a legacy client in the test matrix throughout. Use isolated daemons, temporary homes and sockets, deterministic clocks for expiry and real terminal clients for rendering and input.

| Phase | Deliverable | Evidence required before advancing |
|---|---|---|
| 1 | Frame isolation audit | A 40-column client searches while a 180-column client types. Interleave asynchronous completions, resize and cancellation. Neither steals the other's prompt, cursor, mode, dimensions or feedback. |
| 2 | Named sessions and retained frames | Disconnect all clients with an unsaved edit. Resume from a different terminal. Drop the old connection again after resume. Verify one controller, preserved text and no replay. Test expiry and daemon restart separately. |
| 3 | Presence and *Clients* | A human, phone and agent join. Verify permitted rows, stale presence cleanup, redaction, and accurate activity during idle and reconnect. |
| 4 | Observe, follow and handoff | Follow a moving agent on a narrow display, scroll away and return. Decline, expire and accept requests. Reject late input from the old owner. Prove observers cannot mutate through alternate entry points. |
| 5 | Concurrent editing and recovery | Insert above another cursor, delete its selection, undo interleaved changes, lose an acknowledgement and reconnect mid-snapshot. Verify identical final text, correct positions, no duplicate effects and bounded slow-client queues. |
| 6 | Remote grants and SSH | Use two identities. Revoke one mid-command. Deny out-of-scope saves, evaluation, shell input, capture and access to unrelated buffers. Verify existing local automation still works. |
| 7 | LAN discovery and roaming | Switch between LAN and an overlay during typing. Simulate a wrong return route, protocol mismatch and a different daemon at a remembered address. Verify diagnosis and safe recovery. |
| 8 | Optional relay and mobile client | On a real phone, move from Wi-Fi to cellular without the overlay. Resume the intended frame, acknowledge current text and verify the laptop's independent view. Repeat with the relay disabled and local editing available. |

For every phase record the tested revision, commands, failures and observed behavior. Measure attach latency, time to a usable view after reconnect, retained memory per frame, queue growth and writer latency with a slow reader. Establish budgets from the current daemon before setting release thresholds. No results are claimed here.

## 10. Decisions requested

1. **What persists?** Start with named sessions and opt-in retained frames for the lifetime of the daemon. Decide disk recovery separately.
2. **What is shared?** Share buffer content and revisions. Keep window layouts, pending interactions and navigation private. Decide register and history scope in the phase 1 audit.
3. **Who may resume?** Permit the original client or an authenticated owner through explicit recovery. Use a fresh frame for everyone else.
4. **What happens to unfinished commands?** Cancel incomplete prompts on detach. Let independently submitted jobs continue with visible ownership and cancellation controls.
5. **When may two clients write?** Start with one writer per buffer in the new session model. Require the phase 5 conflict, position and undo tests before allowing concurrent writers.
6. **Whose edit does undo reverse?** Default to the requesting actor within the shared buffer. Keep an explicit conflict when reversal would damage another person's work.
7. **How should agents participate?** Give each agent a named frame with visible activity and an explicit grant. Never silently occupy a person's frame.
8. **What should ship first?** Review phases 1–4 as the first local milestone. Defer network exposure until permissions are enforceable. Keep the relay optional throughout.

The first demonstration needs only two terminals and one daemon. One person edits, the other follows, breaks away to inspect a different line, disconnects and resumes. The first person's cursor never moves because of the second person's navigation. That is the smallest useful proof of this proposal.
