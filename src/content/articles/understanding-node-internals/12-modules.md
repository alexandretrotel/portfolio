---
title: Modules
---

`require` and `import` look like they're part of the language.

Only `import` is, and even then, Node does most of the work.

## CommonJS

CommonJS is the module system Node started with.

When you call `require('./user')`, Node does three things.

First, it resolves the path.

`./user` could be `user.js`, `user.json`, `user.node`, or `user/index.js`, so Node tries them in order.

A bare name like `express` makes it walk up the folders, looking inside every `node_modules` it finds.

Then, it checks the cache.

Every loaded module is stored in `require.cache`, under its full path. If it's there, Node returns it right away.

Otherwise, it reads the file, wraps it in a function, and runs it.

```js
(function (exports, require, module, __filename, __dirname) {
  // your file
});
```

That's where `require`, `module`, and `__dirname` come from.

They aren't globals. They're the parameters of a function wrapped around your code.

Whatever ends up in `module.exports` is what `require` returns.

All of this is synchronous.

`require` reads the file on the main thread and runs it before returning. That's fine at startup, and a bad idea in the middle of a request.

The code lives in `lib/internal/modules/cjs/loader.js`, around a function called `Module._load`.

## Cycles

A module goes into the cache before it runs, so cycles don't loop forever.

If `a.js` requires `b.js`, and `b.js` requires `a.js`, `b.js` gets the exports of `a.js` as they are at that moment.

Often, that's an empty object.

## ES modules

ES modules are part of the language, so V8 knows how to parse and run them.

But V8 doesn't know how to find or read a file, so Node does that part.

Loading an ES module happens in three phases, for the whole graph at once.

- Construction. Node resolves every `import` and reads every file, and V8 parses them, without running anything. That gives the whole graph.
- Linking. V8 connects every import to the export it refers to. These are live bindings, not copies.
- Evaluation. V8 runs each module once, dependencies first.

Since the graph is known before any code runs, loading can be async.

Node reads the files without blocking, and a module can use `await` at its top level.

Resolution is stricter too. There's no extension guessing, so you write `./user.js`, not `./user`.

The code lives in `lib/internal/modules/esm/`.

## Which one runs

Node decides for each file.

- A `.mjs` file is always ESM, and a `.cjs` file always CommonJS.
- A `.js` file follows the nearest `package.json`. With `"type": "module"`, it's ESM.
- Without a `type`, Node looks at the syntax, and treats the file as ESM if it finds `import` or `export`.

## require(esm)

For years, CommonJS couldn't `require` an ES module, because `require` is sync and ESM loading was async.

Now it can, as long as there's no top-level `await` anywhere in the module's graph.

Node loads the graph synchronously, and `require` returns the module's namespace object.

If there's a top-level `await`, you get `ERR_REQUIRE_ASYNC_MODULE`.

That's what finally lets libraries ship ESM only, without breaking everyone still on CommonJS.

The other direction always worked.

`import` can load a CommonJS module, and its `module.exports` becomes the default export.

## TypeScript

Node can also run `.ts` files directly.

It doesn't check any types.

It erases them, replacing them with spaces so the line and column numbers stay the same, and runs what's left.

That's why syntax that needs real code to be generated, like `enum`, doesn't work by default.
