---
title: libuv
---

libuv is the part of Node that talks to the operating system.

It started as a layer to make Node run on Windows, and became a library of its own.

Other projects use it too, like Julia, or uvloop in Python.

## The loop

At its center is one struct, `uv_loop_t`, the event loop.

Everything libuv does is attached to a loop.

Node creates one, the default loop, and runs it on the main thread with `uv_run`.

## Handles

A handle is something that lives for a while and can call you many times.

- `uv_tcp_t` is a TCP socket or server.
- `uv_timer_t` is a timer.
- `uv_signal_t` listens for a signal like `SIGINT`.
- `uv_process_t` is a child process.
- `uv_idle_t`, `uv_prepare_t`, and `uv_check_t` run a callback at a fixed point of every loop iteration.

A TCP server is a handle.

It calls you once for every new connection, for as long as it's open.

## Requests

A request is one operation. It calls you once, when it's done.

- `uv_fs_t` is a file operation, like an open, a read, or a stat.
- `uv_write_t` writes data to a stream.
- `uv_connect_t` opens a connection.
- `uv_getaddrinfo_t` resolves a hostname.
- `uv_work_t` runs a function of your own on the thread pool.

A request often uses a handle.

Writing to a socket is a `uv_write_t` on a `uv_tcp_t`.

## Staying alive

The loop runs as long as it has something to wait for.

That means at least one active handle, like a server listening or a timer counting down, or one request still running.

When there's none left, `uv_run` returns, and Node exits.

That's what we saw in [architecture](/articles/understanding-node-internals/architecture). A script with nothing left to wait for exits right away.

A handle can also be unreferenced.

It keeps working, but it no longer keeps the loop alive on its own.

```js
const timer = setInterval(() => console.log("tick"), 1000);
timer.unref();
```

This script exits right away, because the interval is the only thing left and it doesn't count anymore.

That's useful for background work, like a metrics timer, that shouldn't keep your process running by itself.

If your process doesn't exit and you don't know why, `process.getActiveResourcesInfo()` lists what's keeping the loop alive, like a `Timeout` or a `TCPServerWrap`.

## One interface, three systems

libuv's real job is to hide how different operating systems are.

Linux, macOS, and Windows all have a way to wait on many sockets at once, but each one works differently.

We'll see how in [async I/O and the OS](/articles/understanding-node-internals/async-io-and-the-os).

Files are worse.

Most systems have no good way to read a file without blocking, so libuv sends that work to a few threads, the [thread pool](/articles/understanding-node-internals/the-thread-pool).

From Node's point of view, none of this matters.

It asks libuv for a read, and libuv calls back when it's done.
