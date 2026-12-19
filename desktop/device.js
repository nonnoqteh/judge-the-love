"use strict";
(async () => {
  const token = location.hash.slice(1);
  history.replaceState(null, "", "/");
  const gate = byId("gate"),
    status = byId("status");
  const dummy = byId("key");
  dummy.disabled = true;
  const title = element("h2", "اتصال به پنل");
  const note = element("p", "در حال بررسی این دستگاه…");
  const primary = element("button", "اتصال");
  primary.className = "primary";
  gate.replaceChildren(title, note, dummy, primary);
  dummy.hidden = true;
  primary.hidden = true;
  gate.onsubmit = (e) => e.preventDefault();
  function end() {
    lock();
    title.textContent = "پنل قفل شد";
    note.textContent = "برای ورود دوباره، میان‌بر میوقصر کیه رو باز کن.";
    gate.replaceChildren(title, note, dummy, primary);
    primary.hidden = true;
  }
  if (!token) {
    end();
    return;
  }
  let closed = false;
  async function local(path, data) {
    const res = await fetch("/panel/" + path, {
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      method: data ? "POST" : "GET",
      body: data ? JSON.stringify(data) : undefined,
      cache: "no-store",
      redirect: "error",
      keepalive: path === "close",
    });
    if (!res.ok) throw Error(String(res.status));
    return res.json();
  }
  let timer;
  function closePanel() {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    end();
    local("close", {}).catch(() => {});
  }
  function renew() {
    clearTimeout(timer);
    if (!closed) timer = setTimeout(closePanel, 19 * 60 * 1000);
  }
  renew();
  byId("leave").onclick = closePanel;
  window.addEventListener("pagehide", closePanel);
  const openMonitor = setupMonitor(() => local("monitor"), renew);
  const oldRequest = request;
  request = async (...args) => {
    renew();
    return oldRequest(...args);
  };
  const retry = element("button", "تلاش دوباره");
  const change = element("button", "تنظیم دوبارهٔ اتصال");
  async function unlock() {
    if (closed) return;
    code = token;
    title.textContent = "اتصال به پنل";
    note.textContent = "در حال دریافت اطلاعات از سرور…";
    gate.replaceChildren(title, note, dummy, primary);
    primary.hidden = true;
    await load();
    if (closed || gate.hidden) return;
    title.textContent = "اتصال برقرار نشد";
    note.textContent =
      "اینترنت و روشن بودن سرور رو بررسی کن. اگر سرور یا کلید عوض شده، اتصال رو دوباره تنظیم کن.";
    status.textContent = "";
    gate.append(retry, change);
    if (info.ready) gate.append(action("بررسی وضعیت سرور", () => {code=token; openMonitor();}));
  }
  retry.onclick = unlock;
  let info;
  try {
    info = await local("device");
  } catch {
    end();
    return;
  }
  function setup() {
    title.textContent = "اتصال این دستگاه";
    note.textContent =
      "فقط بار اول، این دستور رو در ترمینال سرور با دسترسی روت اجرا کن. اتصال قبلی پنل ویندوز جایگزین می‌شه.";
    const command = element("textarea", "");
    command.readOnly = true;
    command.dir = "ltr";
    command.rows = 4;
    command.value =
      "cd /opt/mewoghaser-kie && git pull --ff-only origin main && sh deploy/pair-panel.sh " +
      info.key;
    const copy = element("button", "کپی دستور نصب");
    copy.type = "button";
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(command.value);
        copy.textContent = "دستور کپی شد";
      } catch {
        command.select();
        copy.textContent = "Ctrl+C رو بزن";
      }
    };
    const host = element("input", "");
    host.dir = "ltr";
    host.value = info.address || "mewoghaser-kie.nonnoqteh.ir";
    host.required = true;
    const fingerprint = element("input", "");
    fingerprint.dir = "ltr";
    fingerprint.placeholder = "SHA256:…";
    fingerprint.required = true;
    fingerprint.autocomplete = "off";
    const field = (label, input) => {
      const box = element("label", label);
      box.append(input);
      return box;
    };
    const feedback = element("p", "");
    feedback.setAttribute("role", "status");
    primary.hidden = false;
    primary.textContent = "ذخیره و ورود به پنل";
    gate.replaceChildren(
      title,
      note,
      command,
      copy,
      field("آدرس یا IP سرور SSH", host),
      field("اثر انگشت سرور که دستور بالا چاپ کرد", fingerprint),
      feedback,
      dummy,
      primary,
    );
    gate.onsubmit = async (e) => {
      e.preventDefault();
      primary.disabled = true;
      feedback.textContent = "در حال تأیید سرور…";
      try {
        await local("pair", {
          address: host.value,
          fingerprint: fingerprint.value,
        });
        await unlock();
      } catch {
        feedback.textContent =
          "اتصال تأیید نشد. آدرس SSH، اثر انگشت و اجرای دستور روی سرور رو بررسی کن.";
      } finally {
        primary.disabled = false;
      }
    };
  }
  change.onclick = setup;
  if (info.ready) await unlock();
  else setup();
})();
