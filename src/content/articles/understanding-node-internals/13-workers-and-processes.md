---
title: Workers and processes
---

Some work doesn't fit on one thread, like resizing a thousand images, or keeping all 16 cores of a server busy.

Node has three answers, and each one pays for its extra power differently.

## Worker threads

A worker is a new thread, in the same process, that runs its own JavaScript.

```js
import { Worker } from "node:worker_threads";

const worker = new Worker("./resize.js", { workerData: { path } });
worker.on("message", (result) => console.log(result));
```

Each worker gets its own V8 isolate, with its own heap and garbage collector, and its own libuv event loop.

So workers share nothing by default. A variable in one isn't visible in the other.

They talk with messages.

`postMessage` copies the value with the structured clone algorithm, the same one browsers use, and the other side gets it as a `message` event.

Copying a big buffer is slow, so you can transfer it instead.

The memory moves to the other thread, and the sender can't use it anymore.

```js
worker.postMessage(buf.buffer, [buf.buffer]);
```

If you really want shared memory, there's `SharedArrayBuffer`.

Both threads see it at the same time, and `Atomics` lets them read and write it safely.

Starting a worker means creating a new isolate and running Node's bootstrap again, so it's not free.

A worker pool, like Piscina, keeps a few of them running and sends them jobs.

Workers are for CPU work, like resizing images, parsing, or compressing.

For I/O, they don't help. The main thread already waits on thousands of sockets for free.

## Child processes

A child process is a whole other program, in its own process, with its own memory.

`spawn` runs any program, like `git` or `ffmpeg`, and gives you its stdin, stdout, and stderr as streams.

```js
import { spawn } from "node:child_process";

const git = spawn("git", ["log", "--oneline"]);
git.stdout.pipe(process.stdout);
```

Underneath, it's a `uv_process_t` handle.

libuv starts the program with whatever the system offers, and the pipes to it are regular libuv streams, watched by the event loop.

`exec` runs a command through a shell and buffers the whole output.

`execFile` does the same without a shell.

`fork` is a special `spawn` that starts another Node process with an IPC channel, so both sides can `send` messages to each other.

A child process costs more than a worker, since it's a whole new Node with its own memory.

But if it crashes, it can't take your process down with it.

## Cluster

`cluster` is built on `fork`, to run one server on every core.

The primary process forks one worker per core, and each worker calls `listen` on the same port, as if it owned it.

```js
import cluster from "node:cluster";
import http from "node:http";
import { availableParallelism } from "node:os";

if (cluster.isPrimary) {
  for (let i = 0; i < availableParallelism(); i++) {
    cluster.fork();
  }
} else {
  http.createServer((req, res) => res.end("ok")).listen(3000);
}
```

A port can only be bound once, so the workers don't really listen. They ask the primary.

On every system except Windows, the primary accepts every connection itself.

It hands each one to a worker, in turn, by sending the socket's file descriptor over the IPC channel. That's round-robin.

The other way is to let every worker accept on the same shared socket, and let the kernel choose.

It's the default on Windows. Elsewhere, the kernel tends to favour a few processes, which is why Node doesn't use it.

Today, many people skip `cluster` and run one process per core with containers or a process manager, behind a load balancer.

It's the same idea, outside Node.

## Which one

- Workers for CPU work inside one app.
- Child processes to run other programs, or to isolate code that might crash.
- Cluster, or several processes, to use every core for a server.
