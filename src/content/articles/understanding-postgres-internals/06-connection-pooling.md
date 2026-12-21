---
title: Connection pooling
---

We saw in [processes](/articles/understanding-postgres-internals/processes) that every connection gets its own backend process.

That's what makes connections expensive, and it's why almost every app talks to Postgres through a pool.

## Why connections are expensive

Opening a connection is a lot of work.

The client opens a TCP connection, sends a startup message, and goes through authentication, often SCRAM, which takes a few round trips on its own.

Then the postmaster forks a new backend, which loads the catalog data it needs before it can run anything.

All of that happens before your first query, and it can easily take longer than the query itself.

Keeping a connection open has a cost too.

Each backend has its own memory, usually a few megabytes when idle, and more while it sorts or hashes.

Postgres also has work that grows with the number of backends, like checking which transactions are still running every time it takes a snapshot.

That's why `max_connections` is 100 by default.

You can raise it, but past a few hundred backends, Postgres usually gets slower, not faster.

## Client-side pools

The first fix lives in your app.

A client-side pool, like `pg-pool` in node-postgres, opens connections once and keeps them.

When you run a query, it lends you an idle connection, and takes it back when the query is done.

If every connection is busy and the pool is full, your query waits in a queue until one is free.

By default, `pg-pool` keeps up to 10 connections, and closes the ones that stay idle for 10 seconds.

So your app pays for the connection setup once, not on every request.

## Why that's not enough

A client-side pool only knows about its own process.

If you run 20 instances of your app, each with a pool of 10, that's 200 connections, already twice the default limit.

It gets worse with serverless functions.

Every function instance has its own pool, instances come and go all the time, and a traffic spike can start hundreds of them at once.

Most of those connections also sit idle most of the time, each one holding a backend and its memory for nothing.

What you want is one pool shared by all your app instances, sitting in front of Postgres.

## Server-side poolers

That's what a server-side pooler is.

PgBouncer is the most common one.

It's a small program that speaks the [wire protocol](/articles/understanding-postgres-internals/wire-protocol) on both sides.

To your app, it looks like Postgres. Your driver connects to it, authenticates, and sends queries the same way.

To Postgres, it looks like a client. It keeps a small number of real connections open and sends your queries through them.

So thousands of client connections can share a few dozen backends.

PgBouncer is single-threaded and handles every connection in one event loop, which is why it can hold so many of them for so little memory.

There are others, like PgCat, Supavisor, or RDS Proxy on AWS, but they all do the same thing.

Postgres itself doesn't ship with a pooler, so it's always a separate piece you run next to it.

## Session, transaction, and statement pooling

The big question for a server-side pooler is when a client gives its backend back.

PgBouncer has three answers.

In session pooling, a client keeps the same backend for as long as it's connected.

It's the safest mode, since everything works exactly as if you were connected to Postgres directly.

But it doesn't save much. A thousand connected clients still need a thousand backends, even if most of them are idle.

In transaction pooling, a client gets a backend only for the length of a transaction, and gives it back right after `COMMIT` or `ROLLBACK`.

A query outside a transaction counts as its own transaction.

That's where the savings are. Clients spend most of their time between transactions, so a few backends can serve many more clients.

In statement pooling, the backend goes back after every single statement.

PgBouncer refuses transactions with more than one statement in this mode, so it's only useful for apps that never use them.

Most setups run transaction pooling.

## What breaks in transaction mode

Transaction pooling has a catch.

Your next transaction can land on a different backend than the last one.

So anything that lives on the backend, and not inside a transaction, can get lost, or worse, leak to another client.

- `SET` changes a setting for the whole session, so the next client on that backend gets your setting, and you might not get it back. `SET LOCAL` only lasts until the end of the transaction, so it's safe.
- Temporary tables live as long as the session, so they can disappear between two of your transactions.
- Session-level advisory locks, taken with `pg_advisory_lock`, stay held by the backend, not by you. The transaction-level version, `pg_advisory_xact_lock`, is safe.
- `LISTEN` registers the backend for notifications, so they would go to whichever client holds it next.
- Cursors declared `WITH HOLD` outlive the transaction that created them.

Prepared statements used to be on that list too.

A named prepared statement is parsed once on one backend, with a `Parse` message, and only that backend knows about it.

If your next `Bind` lands on another backend, Postgres answers that the statement doesn't exist.

Since version 1.21, PgBouncer can track the prepared statements each client sends through the protocol, and prepare them again on whichever backend the client gets. You turn it on with `max_prepared_statements`.

Statements prepared with SQL `PREPARE` still aren't tracked.

A pooler saves Postgres from doing work it was never built to do at scale, but it only works if your app doesn't rely on the session staying the same.
