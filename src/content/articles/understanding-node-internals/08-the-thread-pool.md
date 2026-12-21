---
title: The thread pool
---

Your code runs on one thread, but libuv has a few more.

It keeps a small pool of worker threads for the work the operating system can't do without blocking.

## Four threads

The pool starts the first time something needs it, with 4 threads by default.

You can change that with the `UV_THREADPOOL_SIZE` environment variable, up to 1024.

It's read once, when the pool starts, so it has to be set before that.

The pool has a single queue. Work goes in, and the first free thread takes it.

When a thread is done, it tells the event loop, and the callback runs in the poll phase, on the main thread.

## What goes there

Not much, but things you use all the time.

- Almost every async `fs` call.
- `dns.lookup`, which calls the system's `getaddrinfo`, a function that blocks.
- The async versions of slow `crypto` functions, like `pbkdf2`, `scrypt`, `randomBytes`, and key generation.
- The async `zlib` functions, to compress and decompress.

Network I/O never goes there.

Sockets don't need threads, as we'll see in [async I/O and the OS](/articles/understanding-node-internals/async-io-and-the-os).

## Why files need threads

A socket can tell you when it's ready.

You ask the kernel to wake you up when it has data, and you go do something else.

Files don't work like that.

For the kernel, a regular file is always ready, even if reading it means waiting for the disk.

So the only portable way to read a file without blocking the main thread is to block another thread instead.

On Linux, libuv can use io_uring, an interface for real async file I/O.

But it's been off by default since libuv 1.49, after a few security issues, so the thread pool still does the work.

## When four isn't enough

Four threads are fine until they aren't.

Since there's one queue for everything, a slow job blocks every job behind it.

```js
import { pbkdf2 } from "node:crypto";

for (let i = 0; i < 5; i++) {
  const start = Date.now();
  pbkdf2("secret", "salt", 600_000, 64, "sha512", () => {
    console.log(i, Date.now() - start, "ms");
  });
}
```

The first four finish together.

The fifth takes twice as long, because it waited for a free thread.

Now imagine those are password hashes on login, in an app that also reads files.

Every `fs.readFile` waits behind them too.

The same happens with `dns.lookup`.

If your DNS server is slow, four slow lookups can freeze every file read in the process.

That's why some HTTP clients resolve names with `dns.resolve` instead.

It asks a DNS server directly over the network, with a library called c-ares, and never touches the pool.

Raising `UV_THREADPOOL_SIZE` helps when the jobs are waiting on I/O.

When they're CPU work, like hashing, more threads than CPU cores only makes them fight over the same cores.
