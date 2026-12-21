---
title: Introduction
---

When I started with Node.js, I thought it was just JavaScript running on a server instead of in a browser.

Later, I ran into the event loop, `process.nextTick`, streams that kept filling my memory, and a thread pool I didn't know existed.

Every time I learned something new, I found out there was more underneath.

Now, I want to take you with me on that journey.

Node.js is not a language. It's a runtime.

It takes an engine built for browsers, V8, plugs it into a C library that talks to the operating system, libuv, and glues them together with a lot of C++ and JavaScript.

So understanding how it works will teach you a lot more than Node itself.

You'll learn about compilers, garbage collection, how an operating system tells you a socket is ready, and how one thread can serve thousands of connections at once.
