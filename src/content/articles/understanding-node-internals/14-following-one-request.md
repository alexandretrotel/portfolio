---
title: Following one request
---

Time to put the pieces back together.

Take this server, start it, and send it a single request.

Everything that happens next touches at least one of the previous chapters.

```js
import { readFile } from "node:fs/promises";
import http from "node:http";

http
  .createServer(async (req, res) => {
    const page = await readFile("./index.html");
    res.end(page);
  })
  .listen(3000);
```

<picture>
  <source srcset="/diagrams/understanding-node-internals/14-following-one-request-1-dark.svg" media="(prefers-color-scheme: dark)" />
  <img src="/diagrams/understanding-node-internals/14-following-one-request-1-light.svg" alt="The client connects, the kernel wakes the event loop, which accepts the connection, reads and parses the request, and calls your handler; the handler reads a file on the thread pool, then writes the response through the kernel" />
</picture>

## Listening

`listen(3000)` goes from `lib/net.js` to the `tcp_wrap` binding, which creates a `uv_tcp_t` handle.

libuv opens a socket, binds it to port 3000, calls `listen`, and adds it to epoll.

Your script ends there.

But the server handle is active, so the event loop starts, and doesn't stop.

It reaches the poll phase, finds nothing to do, and sleeps in `epoll_wait`.

## A connection

A client connects.

The kernel does the TCP handshake on its own, and puts the new connection in the listening socket's queue.

The listening socket becomes ready, and `epoll_wait` returns.

libuv calls `accept4`, gets a new file descriptor, and calls the connection callback in `tcp_wrap.cc`.

That creates a new `TCP` object around a fresh `uv_tcp_t`, and calls into JavaScript, where `lib/net.js` builds a `net.Socket` around it.

The `http` module attaches a parser to the socket, and the socket starts reading.

Its file descriptor goes into epoll too.

## The request

The client sends `GET / HTTP/1.1` and its headers.

The socket becomes ready, and on the next poll, libuv reads the bytes.

For an HTTP server, they don't go through JavaScript yet.

The parser is attached to the socket in C++, so the bytes go straight from libuv to it.

The parser is llhttp, written in TypeScript and compiled to C.

It reads the request line and the headers, and calls into JavaScript once they're complete.

That's where `lib/_http_server.js` creates `req`, an `IncomingMessage`, which is a readable stream for the body.

It also creates `res`, a `ServerResponse`, which is a writable stream.

Then it emits `request`, which calls your handler.

## The handler

Your handler calls `readFile`.

That goes through the `fs` binding, which asks libuv to open the file.

libuv puts the job in the thread pool's queue and returns.

`readFile` returns a promise, `await` suspends your function, and control goes back to the event loop.

The main thread is free again.

If a hundred other requests come in now, it handles them while the file is being read.

On a pool thread, `open` runs.

When it's done, the thread writes to the loop's eventfd, `epoll_wait` wakes up, and the loop runs the callback.

That resolves an internal promise, and `readFile` queues the next step on the pool, a read, then another, then a close.

Each step comes back on the main thread, in the poll phase, followed by the microtask queue.

When the last one is done, the `readFile` promise resolves, and your function continues after `await`.

## The response

`res.end(page)` builds the status line and the headers, adds the body, and writes it all to the socket.

That's a `uv_write_t` request.

libuv tries to write right away. Usually the kernel has room, so the bytes go straight into its send buffer.

If the kernel's buffer is full, libuv keeps the rest, watches the socket in epoll until it can write again, and finishes then.

That's backpressure again, this time from the kernel.

The kernel sends the bytes to the client.

## After the response

HTTP/1.1 keeps the connection open by default.

The socket stays in epoll, waiting for the next request.

If none comes within 5 seconds, Node closes it. That's `server.keepAliveTimeout`.

Closing the socket removes it from epoll and closes its libuv handle, and the `close` event fires in the close callbacks phase.

Then the loop goes back to poll and sleeps, until the next connection.

That's all Node is.

An engine that only knows the language, a C library that knows the operating system, and a lot of glue in between, all taking turns on one thread.
