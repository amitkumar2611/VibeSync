(function (root) {
  "use strict";
  const allowed = new Set([
    "home",
    "processing",
    "reel",
    "music",
    "match",
    "saved",
    "recent",
    "projects",
    "preferences",
    "compliance",
    "studio",
  ]);
  const snapshots = new Map();
  const session = crypto.randomUUID();
  let route = { view: "home" };
  let position = 0;
  let rendering = false;
  let render = null;
  let leave = () => {};
  let canLeave = async () => true;
  let transition = 0;
  let returning = null;
  const normalize = (value) => {
    const result = { view: allowed.has(value?.view) ? value.view : "home" };
    if (
      ["credits", "install"].includes(value?.dialog) &&
      result.view !== "studio"
    )
      result.dialog = value.dialog;
    const fields =
      result.view === "music"
        ? ["collection", "language", "query"]
        : result.view === "match"
          ? ["media"]
          : result.view === "reel"
            ? ["version"]
            : result.view === "studio"
              ? ["project"]
              : [];
    for (const name of fields)
      if (typeof value?.[name] === "string")
        result[name] = value[name].slice(0, name === "query" ? 200 : 100);
    return result;
  };
  const fromUrl = () =>
    normalize(Object.fromEntries(new URLSearchParams(location.hash.slice(1))));
  const url = (value) => {
    const query = new URLSearchParams({ view: value.view });
    if (value.dialog) query.set("dialog", value.dialog);
    if (value.view === "music")
      for (const name of ["collection", "language", "query"])
        if (value[name]) query.set(name, value[name]);
    return (
      location.pathname +
      location.search +
      (value.view === "home" && !value.dialog ? "" : `#${query}`)
    );
  };
  function capture() {
    snapshots.set(position, {
      details: [...document.querySelectorAll("#app details[id]")].map(
        (element) => [element.id, element.open],
      ),
      scroll: scrollY,
    });
    while (snapshots.size > 60) snapshots.delete(snapshots.keys().next().value);
  }
  function restore() {
    const snapshot = snapshots.get(position);
    if (snapshot) {
      for (const [id, open] of snapshot.details) {
        const element = document.getElementById(id);
        if (element) element.open = open;
      }
    }
    document.getElementById("app")?.focus({ preventScroll: true });
    scrollTo(0, snapshot?.scroll || 0);
  }
  function header() {
    const button = document.getElementById("appBack");
    if (button) button.hidden = route.view === "home";
  }
  function enter(view, params = {}, options = {}) {
    if (!render || rendering) return;
    const next = normalize({ view, ...params });
    if (JSON.stringify(next) === JSON.stringify(route)) {
      header();
      return;
    }
    transition++;
    leave(next, false);
    capture();
    const replace =
      options.replace ||
      (route.view === "processing" &&
        ["reel", "match", "studio"].includes(next.view));
    if (!replace) {
      for (const key of snapshots.keys())
        if (key > position) snapshots.delete(key);
      position++;
    }
    route = next;
    history[replace ? "replaceState" : "pushState"](
      { vibesync: session, position, route },
      "",
      url(route),
    );
    header();
  }
  function update(params) {
    if (!render) return;
    route = normalize({ ...route, ...params });
    history.replaceState(
      { vibesync: session, position, route },
      "",
      url(route),
    );
    header();
  }
  function paint() {
    rendering = true;
    try {
      render(route);
    } finally {
      rendering = false;
    }
    header();
    restore();
  }
  function display(next, nextPosition = position) {
    leave(next, true);
    capture();
    route = normalize(next);
    position = nextPosition;
    paint();
  }
  async function request(view, params = {}, options = {}) {
    const next = normalize({ view, ...params });
    const token = ++transition;
    if (!(await canLeave(next)) || token !== transition) return false;
    enter(next.view, next, options);
    paint();
    return true;
  }
  function back() {
    if (position > 0) history.back();
    else return request("home", {}, { replace: true });
  }
  function init(callback, beforeLeave = () => {}, guard = async () => true) {
    render = callback;
    leave = beforeLeave;
    canLeave = guard;
    history.scrollRestoration = "manual";
    route = fromUrl();
    history.replaceState(
      { vibesync: session, position, route },
      "",
      url(route),
    );
    document.getElementById("appBack").onclick = back;
    document.getElementById("installInfo").oncancel = (event) => {
      event.preventDefault();
      back();
    };
    document
      .querySelector('a[href="#app"]')
      ?.addEventListener("click", (event) => {
        event.preventDefault();
        document.getElementById("app")?.focus({ preventScroll: true });
        document.getElementById("app")?.scrollIntoView({ block: "start" });
      });
    addEventListener("popstate", async (event) => {
      const owned = event.state?.vibesync === session;
      const next = owned ? event.state.route : fromUrl();
      const nextPosition = owned ? event.state.position : 0;
      if (returning === nextPosition) {
        returning = null;
        return;
      }
      const token = ++transition;
      const allowed = await canLeave(next);
      if (token !== transition) return;
      if (!allowed) {
        if (owned && nextPosition !== position) {
          returning = position;
          history.go(position - nextPosition);
        } else
          history.replaceState(
            { vibesync: session, position, route },
            "",
            url(route),
          );
        return;
      }
      display(next, nextPosition);
    });
    rendering = true;
    try {
      render(route);
    } finally {
      rendering = false;
    }
    header();
  }
  root.VibeNavigation = {
    init,
    enter,
    update,
    request,
    back,
    openDialog(dialog) {
      enter(route.view, { ...route, dialog });
    },
    get current() {
      return { ...route };
    },
    get restoring() {
      return rendering;
    },
    get revision() {
      return transition;
    },
  };
})(globalThis);
