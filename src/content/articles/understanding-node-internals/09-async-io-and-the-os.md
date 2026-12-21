---
title: Async I/O and the OS
---

One thread can serve ten thousand connections.

That sounds impossible until you see what the kernel does for you.

## Blocking sockets

The simplest way to read from a socket is to call `read`.

If no data has arrived yet, `read` blocks, and your thread sleeps until something comes.

With one thread per connection, that's fine.

With ten thousand connections, that's ten thousand threads, each with its own stack, and almost all of them asleep.

## Non-blocking sockets

libuv sets every socket to non-blocking.

Now `read` never waits.

If there's no data, it returns right away with an error, `EAGAIN`, meaning "try again later".

But when is later?

Calling `read` on every socket in a loop would burn the CPU for nothing.

What you want is to ask the kernel, once, which of your sockets are ready.

## epoll, kqueue, and IOCP

Every operating system has a way to do that, and they're all different.

On Linux, it's epoll.

You create an epoll instance, register the sockets you care about, and call `epoll_wait`. It sleeps until at least one socket is ready, and returns the list.

On macOS and the BSDs, it's kqueue, which works much the same way with `kevent`.

Both tell you a socket is ready. Then you call `read` yourself, and it won't block.

Windows does it the other way around.

With IOCP, I/O completion ports, you start the read first and give the kernel a buffer.

The kernel tells you when the read is done, and the data is already in your buffer.

That's readiness against completion, and making both look the same is a big part of libuv's job.

## The poll phase, again

This is where the poll phase from [the event loop](/articles/understanding-node-internals/the-event-loop) comes from.

On Linux, poll is a call to `epoll_wait`, with a timeout equal to the time left until the next timer.

The thread sleeps in the kernel.

When a packet arrives, the kernel marks the socket as ready and wakes the thread up.

libuv goes through the ready sockets and calls the callback of each one.

```c
// a simplified uv__io_poll on Linux
int n = epoll_wait(epfd, events, 1024, timeout);

for (int i = 0; i < n; i++) {
  uv__io_t *w = events[i].data.ptr;
  w->cb(loop, w, events[i].events);
}
```

The cost doesn't grow with the number of sockets you watch, only with the number that are ready.

That's why one Node process can keep thousands of idle connections open, like websockets, for very little.

## Waking up the loop

The thread pool has a problem.

When a job is done, the main thread might be asleep in `epoll_wait`.

So libuv keeps one more file descriptor in the epoll set, an eventfd on Linux, or a pipe elsewhere.

A thread that finishes a job writes to it.

The kernel sees it as ready, `epoll_wait` returns, and the loop runs the callback.

That's a `uv_async_t` handle, and it's also how a worker thread wakes the main thread when it sends a message.

## Seeing it

On Linux, you can watch Node talk to the kernel with `strace`.

```sh
strace -f -e trace=epoll_wait,accept4,read,write node server.js
```

An idle server shows one `epoll_wait` that never returns.

Send a request, and you'll see it wake up, `accept4` the connection, `read` the request, and `write` the response.
