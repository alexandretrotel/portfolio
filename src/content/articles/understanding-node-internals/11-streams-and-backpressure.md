---
title: Streams and backpressure
---

A file can be bigger than your memory. A socket can send data forever.

Streams let you work with data piece by piece, as it comes, instead of all at once.

## Four kinds

- A readable stream produces data, like `fs.createReadStream` or an incoming HTTP request.
- A writable stream consumes data, like `fs.createWriteStream` or an HTTP response.
- A duplex stream is both, like a TCP socket.
- A transform stream is a duplex whose output is computed from its input, like `zlib.createGzip()`.

They all live in `lib/internal/streams/`, in JavaScript, on top of `EventEmitter`.

## The highWaterMark

Every stream has an internal buffer, and a limit called `highWaterMark`.

For byte streams, it's 64 KB by default since Node 22.

For object mode streams, it's 16 objects.

It's not a hard limit. It's a signal.

## Writing too fast

When you call `write()`, the data goes into the writable's buffer, and the stream writes it out in the background.

`write()` returns `true` while the buffer is under `highWaterMark`, and `false` once it reaches it.

`false` means "stop, I'm full".

The data was still accepted, but you should wait for the `drain` event before writing more.

```js
function writeAll(stream, chunks) {
  let i = 0;

  const next = () => {
    while (i < chunks.length) {
      if (!stream.write(chunks[i++])) {
        stream.once("drain", next);
        return;
      }
    }
    stream.end();
  };

  next();
}
```

If you ignore it, nothing breaks right away.

The buffer just grows, in memory, as fast as you write.

Read a 10 GB file faster than a slow client can download it, and those 10 GB end up in your process.

That's what backpressure prevents.

The slow side tells the fast side to wait, the same way TCP slows down a sender when the receiver can't keep up.

## Reading

A readable stream has two modes.

In paused mode, data waits in the buffer until you call `read()`.

In flowing mode, it's pushed to you through `data` events as soon as it arrives.

Adding a `data` listener or calling `pipe` switches to flowing mode.

A readable has a `highWaterMark` too.

When its buffer is full, it stops asking its source for more.

For a TCP socket, that means Node stops reading from the socket.

The kernel's receive buffer fills up, and TCP tells the other side to slow down.

So backpressure goes all the way to the client.

## pipe and pipeline

`pipe` connects a readable to a writable, and handles backpressure for you.

When `write()` returns `false`, it pauses the readable. On `drain`, it resumes it.

```js
fs.createReadStream("big.log")
  .pipe(zlib.createGzip())
  .pipe(fs.createWriteStream("big.log.gz"));
```

But `pipe` doesn't handle errors.

If the gzip fails, the other streams stay open, and their file descriptors leak.

`pipeline` does the same job, and destroys every stream when one of them fails.

```js
import { pipeline } from "node:stream/promises";

await pipeline(
  fs.createReadStream("big.log"),
  zlib.createGzip(),
  fs.createWriteStream("big.log.gz")
);
```

## Async iteration

Readable streams are also async iterables.

```js
for await (const chunk of fs.createReadStream("big.log")) {
  await save(chunk);
}
```

The loop only asks for the next chunk once `save` is done, so you get backpressure for free.

## Web streams

Node also has web streams, `ReadableStream` and `WritableStream`, the ones `fetch` uses.

They follow the same ideas with a different API.

`Readable.toWeb()` and `Readable.fromWeb()` convert from one to the other.
