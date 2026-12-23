---
title: Bindings
---

`fs.open` is a JavaScript function, but opening a file is a system call, and JavaScript can't make system calls.

Something has to translate between the two, and in Node, that's the bindings.

Let's open the code and watch one call go down and come back up.

## From JavaScript to C++

Open `lib/fs.js` and you'll find this line near the top.

```js
const binding = internalBinding("fs");
```

`internalBinding` is a function only Node's own code can use.

It returns an object full of functions written in C++.

`fs.open`, `fs.read`, and the rest end up calling `binding.open`, `binding.read`, and so on.

## The C++ side

In `src/node_file.cc`, each of these is a C++ function with the same signature.

```cpp
static void Open(const FunctionCallbackInfo<Value>& args) {
  // args[0] is the path, args[1] the flags, args[2] the mode
}
```

V8 calls it with the JavaScript arguments.

The function reads them as V8 values, converts them into C types, and does the work.

At the end of the file, Node registers every function on the binding object, under its name.

Each binding is a module in C++, registered under a name like `fs`, `tcp_wrap`, or `timers`, and set up the first time `internalBinding` asks for it.

## Sync and async

Most bindings have two modes.

When you call `fs.openSync`, the C++ function asks libuv to open the file without a callback.

libuv does it right there, on the main thread, and returns the result.

When you call `fs.open` with a callback, JavaScript also passes a request object, an `FSReqCallback`.

The C++ function hands the work to libuv, with a callback of its own, and returns right away.

libuv sends the work to its thread pool.

When the file is open, libuv calls the C++ callback on the main thread, which calls `oncomplete` on the request object, which calls your callback.

<picture>
  <source srcset="/diagrams/understanding-node-internals/05-bindings-1-dark.svg" media="(prefers-color-scheme: dark)" />
  <img src="/diagrams/understanding-node-internals/05-bindings-1-light.svg" alt="lib/fs.js calls binding.open, node_file.cc calls uv_fs_open and returns, the thread pool opens the file, then libuv calls back into C++, which calls req.oncomplete in JavaScript" />
</picture>

## Handle wraps

Some resources live much longer than one call, like a TCP socket or a timer.

For those, Node creates a C++ object that wraps a libuv handle, and a JavaScript object linked to it.

A `net.Socket` holds a `TCP` object from the `tcp_wrap` binding.

When you write to the socket, the JavaScript calls a method on that object, which calls libuv.

When data arrives, libuv calls C++, which calls `onread` on the JavaScript side.

## Native addons

Your own code can't call `internalBinding`, but it can still load C++, as a native addon.

An addon is a compiled `.node` file, a shared library, that you `require` like any module.

Addons used to talk to V8 directly.

Since V8's API changes all the time, that meant recompiling them for every Node version.

Node-API fixes that. It's a C interface that Node keeps stable, so an addon built once keeps working on later versions.

That's how packages like `sharp` can ship prebuilt binaries.

## Fast calls

Going from JavaScript to C++ has a cost.

V8 has to leave optimized code, wrap the arguments, call the function, and come back.

For small functions called often, V8 has fast API calls.

When TurboFan optimizes the caller, it can call the C++ function directly with plain C types, like any other function call.

Node uses them on hot paths, like `process.hrtime()` and `URL.canParse()`.
