---
title: The event loop
---

The event loop is the part of Node everyone has heard of, and few people have looked at.

It's a loop in libuv's `uv_run`.

Every turn, it goes through the same phases, in the same order.

## The phases

<picture>
  <source srcset="/diagrams/understanding-node-internals/07-the-event-loop-1-dark.svg" media="(prefers-color-scheme: dark)" />
  <img src="/diagrams/understanding-node-internals/07-the-event-loop-1-light.svg" alt="The event loop goes through timers, pending callbacks, idle and prepare, poll, check, and close callbacks, then back to timers" />
</picture>

- Timers runs the callbacks of `setTimeout` and `setInterval` whose time has come.
- Pending callbacks runs a few I/O callbacks deferred from the previous turn, like some TCP errors.
- Idle and prepare are internal. Node uses them for its own bookkeeping.
- Poll waits for I/O and runs the callbacks of what's ready, like a new connection, data on a socket, or a file read finished on the thread pool.
- Check runs the callbacks of `setImmediate`.
- Close callbacks runs what happens when a handle closes, like `socket.on('close')`.

Each phase has its own queue.

The loop runs the callbacks in it until it's empty or it hits a limit, then moves on.

## The poll phase

Poll is where Node spends most of its life.

If nothing is ready, the loop doesn't spin.

It asks the operating system to put the thread to sleep until something happens.

But it can't sleep forever.

It computes how long until the next timer is due, and sleeps at most that long.

If there are `setImmediate` callbacks waiting, it doesn't sleep at all and goes straight to check.

So an idle Node server uses no CPU. It's asleep in poll, waiting for the kernel to wake it up.

## Timers

A timer doesn't fire at a given time.

It fires at the first timers phase after its time has passed.

`setTimeout(fn, 10)` means "in at least 10 ms", never exactly 10.

If the poll phase is busy running callbacks for 50 ms, your timer waits.

Node also doesn't create one libuv timer per `setTimeout`.

It keeps your timers in lists, one per duration, and uses a single libuv timer for whichever one is due first.

That way, a million `setTimeout(fn, 1000)` cost almost nothing to manage.

## setImmediate and setTimeout

These two look alike, but they live in different phases.

```js
setTimeout(() => console.log("timeout"), 0);
setImmediate(() => console.log("immediate"));
```

From the main script, the order changes from one run to the next.

A `setTimeout` of 0 is really 1 ms.

If the loop starts less than 1 ms after the timer was set, it isn't due yet, and the check phase runs first.

Inside an I/O callback, the order is always the same.

```js
fs.readFile(__filename, () => {
  setTimeout(() => console.log("timeout"), 0);
  setImmediate(() => console.log("immediate"));
});
// immediate
// timeout
```

The callback runs in poll. Check comes right after, and timers only on the next turn.

## nextTick and microtasks

Two queues aren't part of libuv at all.

The first is the `process.nextTick` queue, which belongs to Node.

The second is the microtask queue, which belongs to V8. It holds promise callbacks and `queueMicrotask`.

Both run between callbacks, not between phases.

Every time a callback from libuv returns, Node empties the nextTick queue, then the microtask queue, and starts over until both are empty.

```js
setImmediate(() => console.log("immediate"));
Promise.resolve().then(() => console.log("promise"));
process.nextTick(() => console.log("nextTick"));
console.log("sync");
// sync
// nextTick
// promise
// immediate
```

That's in CommonJS.

In an ES module, your top-level code already runs inside a promise job, so `promise` comes before `nextTick`.

Since both queues drain completely, they can starve the loop.

A `nextTick` that schedules another `nextTick`, forever, never lets the loop reach poll, and your server stops answering.

## Blocking the loop

Everything we saw runs on one thread.

So if one callback takes 200 ms, every other request waits 200 ms, timers fire late, and no new connection is accepted.

The usual culprits are `JSON.parse` on a huge body, a regular expression that backtracks, sync `fs` calls, and the `Sync` versions of crypto functions.

You can measure how late the loop runs with `perf_hooks`.

```js
import { monitorEventLoopDelay } from "node:perf_hooks";

const histogram = monitorEventLoopDelay();
histogram.enable();

setInterval(() => {
  console.log(histogram.percentile(99) / 1e6, "ms");
}, 1000);
```
