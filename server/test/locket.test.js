import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { createApp } from "../src/app.js";
import { buildOverlays } from "../src/locketService.js";

describe("buildOverlays", () => {
  it("returns empty array when caption and overlay text are empty", () => {
    assert.deepEqual(buildOverlays({ caption: "   " }), []);
    assert.deepEqual(buildOverlays(), []);
  });

  it("builds standard ultra_thin overlay for plain caption", () => {
    const overlays = buildOverlays({ caption: "Xin chào Locket" });
    assert.equal(overlays.length, 1);
    assert.equal(overlays[0].overlay_id, "caption:standard");
    assert.equal(overlays[0].data.text, "Xin chào Locket");
    assert.equal(overlays[0].data.type, "standard");
    assert.deepEqual(overlays[0].data.background.colors, []);
  });

  it("builds gradient overlay with custom colors and textColor", () => {
    const overlays = buildOverlays({
      caption: "Hoàng hôn",
      overlay: {
        type: "gradient",
        text: "Hoàng hôn",
        textColor: "#18181B",
        colors: ["#FFB800", "#FF8A00", "invalid-color"],
      },
    });
    assert.equal(overlays.length, 1);
    assert.equal(overlays[0].data.type, "static_content");
    assert.equal(overlays[0].data.text_color, "#18181B");
    assert.deepEqual(overlays[0].data.background.colors, ["#FFB800", "#FF8A00"]);
  });

  it("builds time, location, music, review, and weather overlays with prefixes and ids", () => {
    const time = buildOverlays({ overlay: { type: "time", text: "20:30" } });
    assert.equal(time[0].overlay_id, "caption:time");
    assert.equal(time[0].data.text, "🕒 20:30");

    const loc = buildOverlays({ overlay: { type: "location", text: "Sài Gòn" } });
    assert.equal(loc[0].overlay_id, "caption:location");
    assert.equal(loc[0].data.text, "📍 Sài Gòn");

    const music = buildOverlays({ overlay: { type: "music", text: "Lofi Chill" } });
    assert.equal(music[0].overlay_id, "caption:music");
    assert.equal(music[0].data.text, "🎵 Lofi Chill");

    const review = buildOverlays({ overlay: { type: "review", text: "5/5 ngon quá" } });
    assert.equal(review[0].overlay_id, "caption:review");
    assert.equal(review[0].data.text, "⭐ 5/5 ngon quá");

    const weather = buildOverlays({ overlay: { type: "weather", text: "28°C Nắng nhẹ" } });
    assert.equal(weather[0].overlay_id, "caption:weather");
    assert.equal(weather[0].data.text, "🌤️ 28°C Nắng nhẹ");

    const streak = buildOverlays({
      overlay: { type: "streak", text: "12 ngày", colors: ["#FFB800", "#FF512F"] },
    });
    assert.equal(streak[0].overlay_id, "caption:streak");
    assert.equal(streak[0].data.type, "static_content");
    assert.equal(streak[0].data.text, "🔥 12 ngày");
  });
});

describe("API routes", () => {
  let server;
  let baseUrl;
  const originalApiKey = process.env.LOCKET_FIREBASE_API_KEY;

  before(async () => {
    delete process.env.LOCKET_FIREBASE_API_KEY;
    const app = createApp();
    await new Promise((resolve) => {
      server = app.listen(0, "127.0.0.1", resolve);
    });
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    if (originalApiKey !== undefined) {
      process.env.LOCKET_FIREBASE_API_KEY = originalApiKey;
    }
    await new Promise((resolve) => server.close(resolve));
  });

  it("GET /api/health returns ok, sdk, and apiKeyConfigured status", async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.ok, true);
    assert.equal(json.sdk, "locket.js");
    assert.equal(json.apiKeyConfigured, false);
  });

  it("GET / serves built Locket Tuco web app HTML", async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type") || "", /text\/html/);
    const html = await res.text();
    assert.match(html, /Locket Tuco/);
  });

  it("POST /api/auth/login rejects incomplete body with 400", async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "a@b.com" }),
    });
    assert.equal(res.status, 400);
  });

  it("POST /api/auth/login returns 500 with clear message when API key missing", async () => {
    const res = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "a@b.com", password: "secret" }),
    });
    assert.equal(res.status, 500);
    const json = await res.json();
    assert.match(json.message, /LOCKET_FIREBASE_API_KEY/);
  });

  it("POST /api/locket/upload rejects missing media with 400", async () => {
    const form = new FormData();
    form.append("userId", "u1");
    form.append("idToken", "t1");
    const res = await fetch(`${baseUrl}/api/locket/upload`, { method: "POST", body: form });
    assert.equal(res.status, 400);
  });

  it("POST /api/locket/upload rejects missing credentials with 401", async () => {
    const form = new FormData();
    form.append("media", new Blob(["fake-img"], { type: "image/webp" }), "test.webp");
    const res = await fetch(`${baseUrl}/api/locket/upload`, { method: "POST", body: form });
    assert.equal(res.status, 401);
  });

  it("GET /api/locket/presets returns 158 presets and 10 official reactions", async () => {
    const res = await fetch(`${baseUrl}/api/locket/presets`);
    assert.equal(res.status, 200);
    const json = await res.json();
    assert.equal(json.presets.length, 158);
    assert.equal(json.reactions.length, 10);
  });

  it("GET /api/locket/media blocks non-Firebase host with 403", async () => {
    const res = await fetch(`${baseUrl}/api/locket/media?url=https://example.com/secret`);
    assert.equal(res.status, 403);
  });

  it("locket.js read/delete routes reject missing auth headers with 401", async () => {
    const r1 = await fetch(`${baseUrl}/api/locket/friends`);
    assert.equal(r1.status, 401);

    const r2 = await fetch(`${baseUrl}/api/locket/moments`);
    assert.equal(r2.status, 401);

    const r3 = await fetch(`${baseUrl}/api/locket/moments/abc123`, { method: "DELETE" });
    assert.equal(r3.status, 401);

    const r4 = await fetch(`${baseUrl}/api/locket/conversations`);
    assert.equal(r4.status, 401);

    const r5 = await fetch(`${baseUrl}/api/locket/messages?conversationId=c1`);
    assert.equal(r5.status, 401);

    const r6 = await fetch(`${baseUrl}/api/locket/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ receiverUid: "u2", text: "hi" }),
    });
    assert.equal(r6.status, 401);

    const r7 = await fetch(`${baseUrl}/api/locket/moments/abc123/views`);
    assert.equal(r7.status, 401);

    const r8 = await fetch(`${baseUrl}/api/locket/moments/abc123/react`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reaction: "❤️" }),
    });
    assert.equal(r8.status, 401);

    const r9 = await fetch(`${baseUrl}/api/locket/moments/abc123/comment`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ receiverUid: "u2", text: "đẹp quá" }),
    });
    assert.equal(r9.status, 401);

    const r10 = await fetch(`${baseUrl}/api/locket/messages`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId: "c1", messageId: "m1" }),
    });
    assert.equal(r10.status, 401);

    const r11 = await fetch(`${baseUrl}/api/locket/messages/react`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId: "c1", messageId: "m1", emoji: "💛" }),
    });
    assert.equal(r11.status, 401);

    const r12 = await fetch(`${baseUrl}/api/locket/conversations/read`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId: "c1" }),
    });
    assert.equal(r12.status, 401);

    const r13 = await fetch(`${baseUrl}/api/locket/friends/requests`);
    assert.equal(r13.status, 401);

    const r14 = await fetch(`${baseUrl}/api/locket/friends/lookup?username=test`);
    assert.equal(r14.status, 401);

    const r15 = await fetch(`${baseUrl}/api/locket/profile`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ firstName: "A" }),
    });
    assert.equal(r15.status, 401);

    const r16 = await fetch(`${baseUrl}/api/locket/rollcall`);
    assert.equal(r16.status, 401);

    const r17 = await fetch(`${baseUrl}/api/locket/moments/abc123/view`, { method: "POST" });
    assert.equal(r17.status, 401);
  });
});
