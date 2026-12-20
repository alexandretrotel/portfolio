---
title: What React is
---

React isn't one library. It's a set of packages, each with its own job.

## A map of the packages

Here are the main packages in the React repository and what each one does.

- **`react`:** creates elements and exposes the hooks. It holds almost no logic itself.
- **`react-dom`:** the renderer for the browser, with `createRoot`, `hydrateRoot`, and rendering to HTML on the server.
- **`react-reconciler`:** the engine behind every renderer. Fibers, lanes, rendering and committing.
- **`scheduler`:** decides when work runs, and when to give control back to the browser.
- **`react-server`:** Fizz and Flight, the two server renderers.
- **`react-client`:** reads the Flight payload in the browser.

## JSX is just function calls

React code is usually written in JSX, a syntax extension to JavaScript. Under the hood, it compiles down to plain JavaScript.

JSX is not JavaScript. Browsers can't read it. It was created by Facebook alongside React, and TypeScript added support for it later with `.tsx` files.

So before your code runs, a compiler like TypeScript, Babel, esbuild or SWC rewrites it.

React itself never sees JSX.

When you write this.

```jsx
<h1 className="title">Hello</h1>
```

The compiler turns it into a function call from `react/jsx-runtime`.

```js
jsx("h1", { className: "title", children: "Hello" });
```

Fragments are no exception. `<>...</>` becomes `jsx(Fragment, { children })`, where `Fragment` is just `Symbol.for("react.fragment")`.

There are a few variants of this function.

- **`jsx`:** one child or none.
- **`jsxs`:** several static children, written side by side in the JSX.
- **`jsxDEV`:** the development version, with extra checks and warnings.
- **`createElement`:** the old one. Before React 17, every JSX tag became `React.createElement(...)`, which is why you had to import `React` in every file.

## Components return elements

Each of these calls returns a plain object, a React element.

```js
{
  $$typeof: Symbol.for("react.transitional.element"),
  type: "h1",
  key: null,
  props: { className: "title", children: "Hello" },
}
```

So a component is just a function that returns a description of what the UI should look like.

Notice the `$$typeof` field. It holds a symbol, just like `Fragment`.

## Why React uses Symbols

A `Symbol` is a primitive type of JavaScript, like a string or a number, but with one special property.

Every symbol is unique.

```js
Symbol("a") === Symbol("a"); // false, two different symbols
```

Think of it as a name tag that nobody can copy. Two strings with the same text are equal, two symbols never are.

`Symbol.for("react.fragment")` is a variant. It looks the name up in a global registry shared by the whole page, and returns the same symbol every time:

```js
Symbol.for("a") === Symbol.for("a"); // true
```

React uses it so that two copies of React loaded on the same page, by two different bundles for example, still recognize each other's fragments and elements.

Symbols have another property. They can't be written in JSON.

Indeed, `JSON.stringify` simply drops them.

This is why `$$typeof` is a symbol. If someone injects JSON into your app, it can't pretend to be a React element.

## Hooks go through a dispatcher

Open `useState` in the `react` package, and this is what you find.

```js
export function useState(initialState) {
  const dispatcher = resolveDispatcher();
  return dispatcher.useState(initialState);
}
```

It holds no state and does nothing itself. It asks for a "dispatcher" and forwards the call to it.

A dispatcher is just an object holding the real code of every hook.

Something like `{ useState, useEffect, useMemo, ... }`.

The one in use is stored in a shared variable, `ReactSharedInternals.H`.

But `ReactSharedInternals.H` starts empty.

Indeed, the renderer, the part of React that actually runs your components, fills it with the real hooks before your component runs.

For example, in the browser, that's `react-dom`.

Right before calling your component, the renderer swaps in the right dispatcher. Right after, it swaps it out.

Simplified, it looks like this.

```js
ReactSharedInternals.H = HooksDispatcherOnMount; // real hooks
const children = Component(props); // your component calls useState here
ReactSharedInternals.H = ContextOnlyDispatcher; // hooks that throw
```

Depending on the moment, the dispatcher changes too.

`HooksDispatcherOnMount` is used the first time a component renders, to create its state.

`HooksDispatcherOnUpdate` is used on the next renders, to read the state that already exists.

This simple trick explains two things.

- **Why hooks only work inside components.** Outside of a render, the dispatcher in place is `ContextOnlyDispatcher`, whose `useState` throws the famous "Invalid hook call" error. Call a hook in an event handler or a `setTimeout`, and you hit it.
- **Why the same component can run in different engines.** Your component never talks to the browser or the server. It only talks to the dispatcher, and whoever is rendering decides what `useState` means.

## The reconciler and its renderers

The other end is mostly `react-reconciler`.

It's the engine that calls your components, compares the new description with the previous one, and figures out what changed.

But the reconciler doesn't know anything about the DOM.

It asks a "host config" to do the actual work, with functions like `createInstance`, `appendChild`, `commitUpdate` and `removeChild`.

For the browser, they live in `ReactFiberConfigDOM.js`.

Thus, `react-dom` is the reconciler plus a host config for the DOM.

React Native is the same reconciler with a host config for native views.

## Two phases

Every update in the browser goes through two phases.

1. **Render:** React calls your components and computes what changed. Nothing touches the screen yet, so this work can be paused, restarted, or thrown away.
2. **Commit:** React applies the changes to the DOM. This part is synchronous and can't be interrupted.

This is why your components must be pure.

React may call them several times before anything is committed.

`StrictMode` even calls them twice on purpose to catch these bugs for you.

Keep these two phases in mind. The rest of this article is basically a long explanation of them, starting from the server.
