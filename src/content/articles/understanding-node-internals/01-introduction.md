---
title: Introduction
---

Node.js runs your JavaScript on a single thread.

And yet, one Node process can keep thousands of connections open, read files, hash passwords, and answer requests, all at the same time.

For a long time, I just accepted that.

I wrote `await`, things happened in the background, and I never asked where the background was.

Then a server froze because of one slow regular expression.

Another one ran out of memory with a heap that looked almost empty.

A third got slow on login, and the culprit was a pool of four threads I had never heard of.

None of these made sense from the JavaScript side. The answers were all one layer down.

That layer is what this article is about.

We'll start from the engine that runs your code, go through the C++ that connects it to the rest, and end in the kernel, where your server spends most of its time asleep.

Then we'll put it all back together, and follow a single HTTP request from the socket to your handler and back.
