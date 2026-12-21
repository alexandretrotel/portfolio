---
title: Memory and garbage collection
---

Every object you create lives in V8's heap.

You never free it yourself.

The garbage collector does, once nothing points to it anymore.

## The heap

The heap is split into spaces. The two that matter here are the young generation and the old generation.

New objects go into the young generation.

Most objects die young. A request object, a temporary array, a string built for one log line. They're all garbage a few milliseconds later.

Objects that survive long enough move to the old generation, like your caches, your modules, and your database pool.

Very big objects go into their own space, so they're never moved around.

## Scavenge

The young generation is small and cleaned often, with an algorithm called scavenge.

It's split into two halves, and new objects fill one of them.

When it's full, V8 finds every object that's still reachable and copies it to the other half.

Everything left behind is free. Then the halves swap.

Copying sounds slow, but V8 only touches the live objects, and in the young generation, there are few of them.

An object that survives two scavenges moves to the old generation.

## Mark-compact

The old generation is big, and most of its objects are alive, so copying them all would be too slow.

V8 uses mark-compact instead.

It starts from the roots, like the stack and the globals, and marks every object it can reach.

Everything not marked is garbage, and its memory can be reused.

From time to time, V8 also compacts. It moves live objects next to each other, so the memory isn't full of small holes.

## Pauses

While the GC moves objects, your code can't run, since it might hold a pointer to one of them.

That's a pause, and on a server, a pause means slower requests.

So V8's garbage collector, Orinoco, does as much as it can off the main thread.

It marks on helper threads while your JavaScript keeps running, sweeps in the background, and splits what's left into small steps.

The main thread only stops for short moments.

You can watch it happen with `node --trace-gc`.

```text
  31 ms: Scavenge 4.1 (5.8) -> 3.6 (6.8) MB, 0.9 / 0.0 ms
 912 ms: Mark-Compact 42.0 (48.1) -> 30.2 (46.0) MB, 3.4 / 0.0 ms
```

Each line says which collection ran, the heap size before and after, and how long the main thread was paused.

## The heap limit

The old generation has a maximum size.

When Node can't free enough memory to stay under it, the process crashes with `JavaScript heap out of memory`.

The default depends on how much memory the machine has.

You can raise it with `--max-old-space-size`, in megabytes.

Not everything counts toward that limit tho. We'll see in [buffers](/articles/understanding-node-internals/buffers) that the bytes of a `Buffer` live outside the heap.

## Leaks

The GC frees what nothing points to.

A leak is memory that something still points to, by mistake.

The usual suspects are a `Map` used as a cache that never forgets, listeners added on every request and never removed, and closures that keep a big object alive.

A heap snapshot shows you what's in the heap and what's holding on to it.

You can take one from the Chrome DevTools with `node --inspect`, or by sending a signal to a process started with `--heapsnapshot-signal=SIGUSR2`.
