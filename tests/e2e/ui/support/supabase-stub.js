// Test-only stand-in for supabase-js: a signed-in user (Super Admin unless window.__stubRole is set),
// empty tables unless window.__stubRows seeds them, and failures for tables in window.__stubFail.
(function () {
  const user = { id: "00000000-0000-0000-0000-000000000001", email: "admin@test.local", user_metadata: { full_name: "Test Admin" } };
  const session = { access_token: "test-token", refresh_token: "r", user, expires_at: Math.floor(Date.now() / 1000) + 3600 };
  let currentSession = session;
  const role = window.__stubRole || "super_admin";
  const rows = Object.assign({ profiles: [{ id: user.id, role, full_name: "Test Admin", is_active: true }] }, window.__stubRows || {});
  const failing = window.__stubFail || [];
  try { window.__stubAuthCalls = JSON.parse(sessionStorage.getItem("__stubAuthCalls") || "[]"); } catch (_) { window.__stubAuthCalls = []; }
  function recordAuthCall(call) {
    window.__stubAuthCalls.push(call);
    try { sessionStorage.setItem("__stubAuthCalls", JSON.stringify(window.__stubAuthCalls)); } catch (_) {}
  }
  function builder(table) {
    let single = false, maybe = false;
    const result = () => {
      if (failing.includes(table)) return { data: null, error: { message: "Stubbed failure for " + table } };
      const data = rows[table] || [];
      if (single || maybe) return { data: data[0] || null, error: null };
      return { data, error: null, count: data.length };
    };
    const b = new Proxy({}, {
      get(_, prop) {
        if (prop === "then") return (res, rej) => Promise.resolve(result()).then(res, rej);
        if (prop === "single") return () => { single = true; return b; };
        if (prop === "maybeSingle") return () => { maybe = true; return b; };
        return () => b;
      }
    });
    return b;
  }
  const channel = () => { const c = { on: () => c, subscribe: (cb) => { try { cb && cb("SUBSCRIBED"); } catch (_) {} return c; }, unsubscribe: () => Promise.resolve() }; return c; };
  window.supabase = {
    createClient() {
      return {
        auth: {
          getSession: async () => ({ data: { session: currentSession }, error: null }),
          getUser: async () => ({ data: { user }, error: null }),
          onAuthStateChange: (callback) => { window.__stubAuthListener = callback; return { data: { subscription: { unsubscribe() {} } } }; },
          verifyOtp: async args => { recordAuthCall({ method: "verifyOtp", args }); return window.__stubFailOtp ? { data: { session: null }, error: { message: "Email link is invalid or has expired" } } : { data: { session }, error: null }; },
          exchangeCodeForSession: async code => { recordAuthCall({ method: "exchangeCodeForSession", code }); return { data: { session }, error: null }; },
          setSession: async tokens => { recordAuthCall({ method: "setSession", tokens }); currentSession = session; return { data: { session }, error: null }; },
          updateUser: async attributes => { recordAuthCall({ method: "updateUser", attributes }); return { data: { user }, error: null }; },
          signOut: async options => { recordAuthCall({ method: "signOut", options }); currentSession = null; return { error: null }; },
          refreshSession: async () => ({ data: { session }, error: null }),
        },
        from: builder,
        rpc: name => builder("rpc:" + name),
        channel, removeChannel: () => {}, removeAllChannels: () => {},
        functions: { invoke: async () => ({ data: null, error: null }) },
        storage: { from: () => ({ upload: async () => ({}), getPublicUrl: () => ({ data: { publicUrl: "" } }), createSignedUrl: async () => ({ data: null }) }) },
      };
    }
  };
})();
