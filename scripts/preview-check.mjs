import assert from "node:assert/strict";
const endpoint = "http://127.0.0.1:8184/v1/projects/demo-mithra-v2/databases/(default)/documents/";
const auth =
  "http://127.0.0.1:9194/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key";
const api = "http://127.0.0.1:3184/api/operations";
assert.equal((await fetch(endpoint + "customers?pageSize=1")).status, 403);
assert.equal((await fetch(api, { method: "POST", body: "{}" })).status, 401);
for (const role of ["agent", "admin"]) {
  const login = await fetch(auth, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: role + "@mithra.test",
      password: "Mithra-Test-26",
      returnSecureToken: true,
    }),
  });
  const { idToken } = await login.json();
  assert.ok(idToken);
  const headers = { authorization: "Bearer " + idToken, "Content-Type": "application/json" };
  for (const col of ["customers", "audit", "transactions", "products", "counters"]) {
    const res = await fetch(endpoint + col + "?pageSize=1", { headers });
    assert.equal(
      res.status,
      col === "customers" || (role === "admin" && col !== "counters") ? 200 : 403,
      role + " " + col,
    );
  }
  if (role === "agent") {
    const res = await fetch(api, { headers, method: "POST", body: JSON.stringify({ type: "reminders" }) });
    assert.equal(res.status, 403);
  }
}
console.log("Local authentication and role boundaries verified.");
