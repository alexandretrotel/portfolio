---
title: Buffers
---

JavaScript strings are text. Files and sockets are bytes.

`Buffer` is how Node holds bytes.

## A Uint8Array

A `Buffer` is a `Uint8Array` with extra methods. The class literally extends it.

```js
const buf = Buffer.from("héllo");

console.log(buf); // <Buffer 68 c3 a9 6c 6c 6f>
console.log(buf instanceof Uint8Array); // true
console.log(buf.length); // 6
```

`é` takes two bytes in UTF-8, so a string of 5 characters becomes 6 bytes.

## Outside the heap

The bytes of a `Buffer` don't live in V8's heap.

The `Buffer` itself is a small object in the heap.

The bytes it points to live in the backing store of an `ArrayBuffer`, allocated separately.

So the garbage collector never copies them.

And C++ code and libuv can read and write them directly, without converting anything. That's what makes writing a buffer to a socket cheap.

You can see it with `process.memoryUsage()`.

```js
console.log(process.memoryUsage());
// { rss, heapTotal, heapUsed, external, arrayBuffers }
```

`heapUsed` is what's in V8's heap.

`arrayBuffers` is the memory behind your buffers, and `external` includes it.

That memory is still freed when the `Buffer` is collected, but it doesn't count toward the heap limit.

That's why a process can run out of memory while `heapUsed` looks small.

## The pool

Asking the system for memory for every small buffer would be slow.

So Node keeps a pool, a single `ArrayBuffer` of 8 KB, and cuts small buffers out of it.

`Buffer.allocUnsafe(n)` and `Buffer.from(string)` use it when the size is under 4 KB, half the pool.

```js
const a = Buffer.allocUnsafe(10);
const b = Buffer.allocUnsafe(10);

console.log(a.buffer === b.buffer); // true
```

Both buffers are views on the same `ArrayBuffer`.

There's a catch tho.

If you keep a 10-byte buffer forever, the whole 8 KB pool stays in memory with it.

`buf.subarray()` works the same way.

It doesn't copy anything. It's a new view on the same memory, so changing one changes the other.

## alloc and allocUnsafe

`Buffer.alloc(n)` gives you memory filled with zeros.

`Buffer.allocUnsafe(n)` skips the zeroing, so it's faster.

But the memory can still hold whatever was there before, like a piece of a previous request.

Only use it when you're about to overwrite every byte.

## Strings and encodings

Going from a string to bytes always costs a copy, since V8 stores strings in its own formats, Latin-1 or UTF-16.

`Buffer.from(str)` and `buf.toString()` do the conversion in C++.

Node uses simdutf for it, a library that uses SIMD instructions to validate and convert many bytes at once.

Decoding a stream chunk by chunk has its own problem.

A character of several bytes can be cut between two chunks.

That's why `setEncoding` on a stream uses a `StringDecoder`, which keeps the half character until the next chunk arrives.
