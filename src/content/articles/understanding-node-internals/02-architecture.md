---
title: Architecture
---

The `node` binary looks like one program, but it's several projects packed together.

Some of it is JavaScript, some of it is C++, and a good part was written by other teams entirely.

Here's how the pieces fit, before we open each one.

## Four layers

Node is made of four layers, stacked on top of each other.

- The core library, in JavaScript. That's `fs`, `http`, `stream`, and every other module you import from `node:`.
- The bindings, C++ code that exposes what's below to JavaScript.
- V8, the engine that runs JavaScript.
- libuv, the C library that talks to the operating system.

<picture>
  <source srcset="/diagrams/understanding-node-internals/02-architecture-1-dark.svg" media="(prefers-color-scheme: dark)" />
  <img src="/diagrams/understanding-node-internals/02-architecture-1-light.svg" alt="Your code calls the core library in JavaScript, which calls the C++ bindings, which use V8 to run JavaScript and libuv to talk to the operating system" />
</picture>

You can see the same split in the source code.

- `lib/` holds the core library.
- `src/` holds the bindings and the rest of the C++ runtime.
- `deps/` holds the code Node didn't write, like V8, libuv, llhttp to parse HTTP, and OpenSSL for crypto.

## V8

V8 is the JavaScript engine from Chrome.

It parses your code, compiles it to machine code, and manages its memory.

But V8 only knows the language.

It has no idea what a file, a socket, or a timer is.

`setTimeout` isn't part of JavaScript. Neither is `fetch`.

In a browser, the browser adds them. In Node, Node does.

## libuv

libuv does everything V8 can't.

It was written for Node, and gives one interface to read files, open sockets, run timers, and start processes, on Linux, macOS, and Windows.

It also runs the event loop, the loop that waits for something to happen and calls the right code when it does.

## The bindings

The bindings sit in the middle.

When you call `fs.readFile`, the JavaScript in `lib/fs.js` calls a C++ function in `src/node_file.cc`, which asks libuv to read the file.

When the file is read, libuv calls back into C++, which calls your JavaScript callback through V8.

## One thread for your code

Your JavaScript runs on one thread, the main thread.

That's the thread that runs the event loop too.

So while your code runs, nothing else does. No callback can interrupt it.

That's why a long `for` loop freezes your whole server, and why you never need a lock around a variable.

But Node itself is not single-threaded.

V8 collects garbage on other threads, and libuv keeps a pool of threads for the work the operating system can't do without blocking.

## Starting Node

When you run `node app.js`, a few things happen before your first line runs.

Node starts V8 and creates an isolate, a separate instance of the engine with its own heap.

Inside it, it creates a context, the global scope where `globalThis` lives.

Then it runs its own bootstrap code from `lib/internal/bootstrap/`, which sets up `process`, `require`, timers, and the rest.

Most of that work is done once, when Node is built, and saved in a snapshot. Node loads the snapshot instead of running it all on every start.

Then it runs `app.js`.

When your script is done, Node enters the event loop, and stays there as long as something can still call your code, like a server listening or a timer waiting.

When nothing is left, the process exits.

That's why a script with only a `console.log` exits right away, and one with `http.createServer().listen()` never does.
