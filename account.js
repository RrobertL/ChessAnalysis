export async function connect() {
  if (window.packed) return null;
  async function api(route, data = {}) {
    const res = await fetch("/api/" + route, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(12000),
    });
    const result = await res.json();
    if (!res.ok)
      throw Error(result.error || "Account unavailable. Reload and try again.");
    return result;
  }
  try {
    const { user } = await api("session");
    if (user === undefined) return null;
    const uid = user?.uid;
    let report,
      queue = Promise.resolve();
    const save = (kind, data, source) =>
      api("save", { uid, kind, data, source });
    const channel =
      typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel("tempo-account")
        : null;
    if (channel) channel.onmessage = () => location.reload();
    const change = async (route, data) => {
      await api(route, data);
      channel?.postMessage("changed");
      location.reload();
    };
    return {
      user,
      login: (name, password, create) =>
        change(create ? "register" : "login", { name, password }),
      logout: () => change("logout", { uid }),
      history: uid
        ? {
            async read() {
              const result = await api("history", { uid });
              let cursor = result.cursor;
              while (cursor) {
                const page = await api("history", { uid, cursor });
                result.reviews.push(...page.reviews);
                cursor = page.cursor;
              }
              report = result.report;
              return result;
            },
            loadReport: () => report,
            saveReport: (r) => {
              report = r;
              queue = queue.catch(() => {}).then(() => save("report", r));
              return queue;
            },
            saveName: (source, name) => save("handle", name, source),
            saveGame: ({ source, user, raw, data, deep, reviewedAt }) =>
              save("game", {
                source,
                user,
                raw,
                deep: !!deep,
                reviewedAt,
                analysis: JSON.stringify(data),
              }),
          }
        : null,
    };
  } catch {
    return null;
  }
}
