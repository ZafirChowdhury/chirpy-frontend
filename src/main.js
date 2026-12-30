import { readSession, request, saveSession } from "./api.js";
import "./style.css";

const app = document.querySelector("#app");
const MAX_CHIRP_LENGTH = 140;
const state = {
  session: readSession(),
  route: readRoute(),
  feed: [],
  authorFilter: "",
  notice: "",
};

function readRoute() {
  const hash = window.location.hash.replace(/^#\/?/, "");
  const [path, id] = hash.split("/");
  if (path === "chirps" && id) return { page: "detail", id: decodeURIComponent(id) };
  if (["login", "register", "settings"].includes(path)) return { page: path };
  return { page: "feed" };
}

function el(tag, className = "", text = "") {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

function link(label, route, className = "") {
  const node = el("a", className, label);
  node.href = `#/${route}`;
  return node;
}

function button(label, className, onClick, type = "button") {
  const node = el("button", className, label);
  node.type = type;
  node.addEventListener("click", onClick);
  return node;
}

function field(labelText, name, { type = "text", value = "", autocomplete = "", required = true } = {}) {
  const wrapper = el("label", "block space-y-2");
  wrapper.append(el("span", "text-sm font-semibold text-stone-700", labelText));
  const input = el("input", "w-full rounded-xl border border-stone-200 bg-white px-4 py-3 text-stone-900 shadow-sm transition placeholder:text-stone-400 focus:border-emerald-500 focus:outline-none");
  input.name = name;
  input.type = type;
  input.value = value;
  input.required = required;
  if (autocomplete) input.autocomplete = autocomplete;
  wrapper.append(input);
  return { wrapper, input };
}

function showNotice(message) {
  state.notice = message;
  const region = document.querySelector("#notice");
  if (region) {
    region.textContent = message;
    region.classList.remove("hidden");
    window.setTimeout(() => {
      state.notice = "";
      const currentRegion = document.querySelector("#notice");
      if (currentRegion) {
        currentRegion.textContent = "";
        currentRegion.classList.add("hidden");
      }
    }, 4000);
  }
}

function formatDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "just now";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function makeHeader() {
  const header = el("header", "sticky top-0 z-10 border-b border-stone-200/80 bg-stone-50/90 backdrop-blur-xl");
  const nav = el("div", "mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8");
  const brand = link("", "", "flex items-center gap-3 no-underline");
  const mark = el("span", "grid h-10 w-10 place-items-center rounded-2xl bg-emerald-500 text-xl font-black text-white shadow-lg shadow-emerald-500/20", "c");
  const brandCopy = el("span", "leading-tight");
  brandCopy.append(el("span", "block text-lg font-black tracking-tight text-stone-900", "chirpy"));
  brandCopy.append(el("span", "hidden text-xs text-stone-500 sm:block", "Make a little noise."));
  brand.append(mark, brandCopy);
  brand.href = "#/";

  const actions = el("nav", "flex items-center gap-2 sm:gap-3");
  actions.setAttribute("aria-label", "Main navigation");
  actions.append(link("The feed", "", "rounded-full px-3 py-2 text-sm font-semibold text-stone-600 transition hover:bg-stone-200/70 hover:text-stone-900"));
  if (state.session?.user) {
    actions.append(link("Settings", "settings", "hidden rounded-full px-3 py-2 text-sm font-semibold text-stone-600 transition hover:bg-stone-200/70 hover:text-stone-900 sm:inline-flex"));
    actions.append(button("Log out", "rounded-full border border-stone-200 bg-white px-4 py-2 text-sm font-bold text-stone-700 shadow-sm transition hover:border-stone-300 hover:bg-stone-100", logout));
  } else {
    actions.append(link("Log in", "login", "rounded-full px-3 py-2 text-sm font-semibold text-stone-600 transition hover:bg-stone-200/70"));
    actions.append(link("Join Chirpy", "register", "rounded-full bg-stone-900 px-4 py-2 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-700"));
  }
  nav.append(brand, actions);
  header.append(nav);
  return header;
}

function pageFrame(kicker, title, description = "") {
  const section = el("section", "mx-auto w-full max-w-3xl px-5 pb-20 pt-10 sm:px-8 sm:pt-14");
  const intro = el("div", "mb-8");
  intro.append(el("p", "mb-3 text-xs font-black uppercase tracking-[0.2em] text-emerald-700", kicker));
  intro.append(el("h1", "text-3xl font-black tracking-tight text-stone-950 sm:text-4xl", title));
  if (description) intro.append(el("p", "mt-3 max-w-xl text-base leading-7 text-stone-600", description));
  section.append(intro);
  return section;
}

function emptyPanel(title, description, action) {
  const panel = el("div", "rounded-3xl border border-dashed border-stone-300 bg-white/70 px-6 py-12 text-center");
  panel.append(el("div", "mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-emerald-100 text-xl text-emerald-700", "✳"));
  panel.append(el("h2", "text-lg font-bold text-stone-900", title));
  panel.append(el("p", "mx-auto mt-2 max-w-sm text-sm leading-6 text-stone-500", description));
  if (action) panel.append(action);
  return panel;
}

function chirpCard(chirp, index = 0) {
  const card = el("article", "chirp-card rounded-3xl border border-stone-200/80 bg-white p-5 shadow-sm shadow-stone-900/[0.03] transition hover:-translate-y-0.5 hover:shadow-md sm:p-6");
  card.style.animationDelay = `${Math.min(index, 6) * 45}ms`;
  const top = el("div", "flex items-start justify-between gap-4");
  const author = link(`chirped by ${shortAuthor(chirp.user_id)}`, "", "text-sm font-bold text-stone-700 transition hover:text-emerald-700");
  author.addEventListener("click", (event) => {
    event.preventDefault();
    state.authorFilter = chirp.user_id || "";
    window.location.hash = "#/";
    render();
  });
  const meta = el("div", "min-w-0");
  meta.append(author);
  meta.append(el("p", "mt-1 text-xs text-stone-400", formatDate(chirp.created_at)));
  const controls = el("div", "flex shrink-0 items-center gap-2");
  controls.append(link("Open", `chirps/${encodeURIComponent(chirp.id)}`, "rounded-full px-3 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-50"));
  if (canDelete(chirp)) {
    controls.append(button("Delete", "rounded-full px-3 py-1.5 text-xs font-bold text-stone-400 transition hover:bg-red-50 hover:text-red-700", () => deleteChirp(chirp.id)));
  }
  top.append(meta, controls);
  const body = el("p", "mt-5 whitespace-pre-wrap break-words text-[1.05rem] leading-8 text-stone-800", chirp.body || "");
  card.append(top, body);
  return card;
}

function shortAuthor(userId) {
  if (!userId) return "a Chirpy member";
  return `member ${userId.slice(0, 8)}`;
}

function canDelete(chirp) {
  return Boolean(state.session?.user?.id && chirp.user_id === state.session.user.id);
}

function renderFeed() {
  const page = pageFrame("A little corner of the internet", "The Chirpy feed", "Small thoughts, shared out loud. Catch up with the community or add your own.");
  if (state.session?.user) page.append(composeForm());
  else {
    const invite = el("div", "mb-7 flex flex-col gap-4 rounded-3xl bg-emerald-950 p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-7");
    const copy = el("div");
    copy.append(el("p", "text-lg font-bold", "Got 140 characters?"));
    copy.append(el("p", "mt-1 text-sm leading-6 text-emerald-100/80", "Join Chirpy to add your voice to the feed."));
    invite.append(copy, link("Create an account", "register", "inline-flex shrink-0 items-center justify-center rounded-full bg-white px-5 py-3 text-sm font-bold text-emerald-950 transition hover:bg-emerald-100"));
    page.append(invite);
  }

  const toolbar = el("div", "mb-4 flex flex-wrap items-center justify-between gap-3");
  const label = el("label", "flex items-center gap-2 text-sm font-semibold text-stone-600");
  label.append(document.createTextNode("Author"));
  const select = el("select", "max-w-56 rounded-full border border-stone-200 bg-white px-4 py-2 text-sm font-semibold text-stone-700 shadow-sm");
  select.setAttribute("aria-label", "Filter chirps by author");
  const allAuthors = document.createElement("option");
  allAuthors.value = "";
  allAuthors.textContent = "Everyone";
  select.append(allAuthors);
  const authors = [...new Set(state.feed.map((chirp) => chirp.user_id).filter(Boolean))];
  for (const id of authors) {
    const option = document.createElement("option");
    option.value = id;
    option.textContent = shortAuthor(id);
    select.append(option);
  }
  select.value = state.authorFilter;
  select.addEventListener("change", () => {
    state.authorFilter = select.value;
    loadFeed();
  });
  label.append(select);
  toolbar.append(label, el("span", "text-xs font-medium text-stone-400", "Newest first"));
  page.append(toolbar);

  const list = el("div", "space-y-4");
  if (state.loadingFeed) {
    list.append(emptyPanel("Fetching the latest chirps…", "Just a moment while the feed loads."));
  } else if (state.feedError) {
    list.append(emptyPanel("The feed couldn't load", state.feedError, button("Try again", "mt-5 rounded-full bg-stone-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700", loadFeed)));
  } else if (!state.feed.length) {
    const filtered = Boolean(state.authorFilter);
    const action = filtered
      ? button(
          "Show everyone",
          "mt-5 rounded-full bg-stone-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700",
          () => {
            state.authorFilter = "";
            loadFeed();
          },
        )
      : null;
    list.append(
      emptyPanel(
        filtered ? "No chirps from this author yet" : "It's quiet in here",
        filtered
          ? "Choose Everyone to see the rest of the feed."
          : "Be the first to share a thought.",
        action,
      ),
    );
  } else {
    state.feed.forEach((chirp, index) => list.append(chirpCard(chirp, index)));
  }
  page.append(list);
  return page;
}

function composeForm() {
  const panel = el("form", "mb-7 rounded-3xl border border-emerald-200/70 bg-white p-5 shadow-sm shadow-emerald-900/[0.04] sm:p-6");
  panel.addEventListener("submit", publishChirp);
  const heading = el("div", "mb-4 flex items-center justify-between gap-3");
  const greeting = state.session.user.email ? `Hey, ${state.session.user.email.split("@")[0]}` : "What's on your mind?";
  heading.append(el("h2", "font-bold text-stone-900", greeting));
  heading.append(el("span", "rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800", "140 characters"));
  const textarea = el("textarea", "min-h-28 w-full resize-y rounded-2xl border border-stone-200 bg-stone-50/70 px-4 py-3 leading-6 text-stone-900 placeholder:text-stone-400 focus:border-emerald-500 focus:bg-white focus:outline-none");
  textarea.name = "body";
  textarea.maxLength = MAX_CHIRP_LENGTH + 1;
  textarea.placeholder = "A thought, a moment, a little chirp…";
  textarea.required = true;
  const footer = el("div", "mt-3 flex flex-wrap items-center justify-between gap-3");
  const count = el("span", "text-sm text-stone-400", `0 / ${MAX_CHIRP_LENGTH}`);
  textarea.addEventListener("input", () => {
    const length = textarea.value.length;
    count.textContent = `${length} / ${MAX_CHIRP_LENGTH}`;
    count.className = `text-sm ${length > MAX_CHIRP_LENGTH ? "font-bold text-red-600" : "text-stone-400"}`;
  });
  const submit = el("button", "rounded-full bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-sm shadow-emerald-700/20 transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50", "Chirp it");
  submit.type = "submit";
  footer.append(count, submit);
  panel.append(heading, textarea, footer);
  return panel;
}

async function publishChirp(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const body = new FormData(form).get("body").trim();
  if (!body) return showNotice("Write something before chirping.");
  if (body.length > MAX_CHIRP_LENGTH) return showNotice(`A chirp can be up to ${MAX_CHIRP_LENGTH} characters.`);

  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  submit.textContent = "Sending…";
  try {
    await request("/api/chirps", { method: "POST", body: { body } });
    showNotice("Your chirp is out in the world.");
    await loadFeed();
  } catch (error) {
    showNotice(error.message);
    submit.disabled = false;
    submit.textContent = "Chirp it";
  }
}

async function deleteChirp(id) {
  if (!window.confirm("Delete this chirp? This can't be undone.")) return;
  try {
    await request(`/api/chirps/${encodeURIComponent(id)}`, { method: "DELETE" });
    showNotice("Chirp deleted.");
    if (state.route.page === "detail") window.location.hash = "#/";
    await loadFeed();
  } catch (error) {
    showNotice(error.message);
  }
}

async function loadFeed() {
  state.loadingFeed = true;
  state.feedError = "";
  render();
  const params = new URLSearchParams({ sort: "desc" });
  if (state.authorFilter) params.set("author_id", state.authorFilter);
  try {
    const data = await request(`/api/chirps?${params.toString()}`, { auth: false });
    state.feed = Array.isArray(data) ? data.sort((a, b) => new Date(b.created_at) - new Date(a.created_at)) : [];
  } catch (error) {
    state.feedError = error.message;
  } finally {
    state.loadingFeed = false;
    render();
  }
}

function renderAuth(pageName) {
  const register = pageName === "register";
  const page = pageFrame(register ? "Find your voice" : "Welcome back", register ? "Make yourself at home." : "Good to see you again.", register ? "A Chirpy account is all you need to start sharing." : "Sign in and pick up where you left off.");
  const form = el("form", "space-y-5 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8");
  form.addEventListener("submit", (event) => submitAuth(event, register));
  const email = field("Email address", "email", { type: "email", autocomplete: "email" });
  const password = field("Password", "password", { type: "password", autocomplete: register ? "new-password" : "current-password" });
  if (register) password.input.minLength = 8;
  const submit = el("button", "w-full rounded-full bg-emerald-600 px-5 py-3 font-bold text-white shadow-sm shadow-emerald-700/20 transition hover:bg-emerald-700 disabled:opacity-60", register ? "Create account" : "Log in");
  submit.type = "submit";
  form.append(email.wrapper, password.wrapper, submit);
  const foot = el("p", "mt-5 text-center text-sm text-stone-500");
  foot.append(document.createTextNode(register ? "Already chirping? " : "New around here? "));
  foot.append(link(register ? "Log in" : "Create an account", register ? "login" : "register", "font-bold text-emerald-700 hover:text-emerald-900"));
  page.append(form, foot);
  return page;
}

async function submitAuth(event, register) {
  event.preventDefault();
  const form = event.currentTarget;
  const submit = form.querySelector('button[type="submit"]');
  const email = new FormData(form).get("email").trim();
  const password = new FormData(form).get("password");
  submit.disabled = true;
  submit.textContent = register ? "Creating…" : "Signing in…";
  try {
    const credentials = { email, password };
    let data = await request(register ? "/api/users" : "/api/login", {
      method: "POST",
      auth: false,
      body: credentials,
    });
    if (register && (!data?.token || !data?.refresh_token)) {
      data = await request("/api/login", {
        method: "POST",
        auth: false,
        body: credentials,
      });
    }
    if (!data?.id || !data?.token || !data?.refresh_token) {
      throw new Error("The API did not return a complete login session.");
    }
    state.session = {
      token: data.token,
      refreshToken: data.refresh_token,
      user: { id: data.id, email: data.email },
    };
    saveSession(state.session);
    showNotice(register ? "Welcome to Chirpy!" : "You're signed in.");
    window.location.hash = "#/";
  } catch (error) {
    showNotice(error.message);
    submit.disabled = false;
    submit.textContent = register ? "Create account" : "Log in";
  }
}

function renderSettings() {
  const page = pageFrame("Your account", "Account settings", "Update the email and password on your Chirpy account.");
  const form = el("form", "space-y-5 rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8");
  form.addEventListener("submit", updateAccount);
  const email = field("Email address", "email", { type: "email", value: state.session.user.email || "", autocomplete: "email" });
  const password = field("New password", "password", { type: "password", autocomplete: "new-password" });
  password.input.minLength = 8;
  password.input.placeholder = "At least 8 characters";
  const submit = el("button", "w-full rounded-full bg-emerald-600 px-5 py-3 font-bold text-white shadow-sm shadow-emerald-700/20 transition hover:bg-emerald-700 disabled:opacity-60", "Save changes");
  submit.type = "submit";
  form.append(email.wrapper, password.wrapper, submit);
  page.append(form);
  return page;
}

async function updateAccount(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const data = new FormData(form);
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  submit.textContent = "Saving…";
  try {
    const updated = await request("/api/users", {
      method: "PUT",
      body: { email: data.get("email").trim(), password: data.get("password") },
    });
    state.session.user = { ...state.session.user, ...updated };
    if (updated.token) state.session.token = updated.token;
    if (updated.refresh_token) state.session.refreshToken = updated.refresh_token;
    saveSession(state.session);
    showNotice("Your account details are updated.");
    render();
  } catch (error) {
    showNotice(error.message);
    submit.disabled = false;
    submit.textContent = "Save changes";
  }
}

function renderDetail() {
  const chirpId = state.route.id;
  const page = pageFrame("One little thought", "Chirp detail");
  page.append(link("← Back to the feed", "", "mb-5 inline-flex rounded-full px-3 py-2 text-sm font-bold text-emerald-800 transition hover:bg-emerald-50"));
  const container = el("div", "space-y-4");
  container.append(emptyPanel("Loading chirp…", "Fetching the original post."));
  page.append(container);
  request(`/api/chirps/${encodeURIComponent(chirpId)}`, { auth: false })
    .then((chirp) => {
      if (state.route.page === "detail" && state.route.id === chirpId) {
        container.replaceChildren(chirpCard(chirp));
      }
    })
    .catch((error) => {
      if (state.route.page === "detail" && state.route.id === chirpId) {
        container.replaceChildren(emptyPanel("We couldn't find that chirp", error.message, link("Back to the feed", "", "mt-5 inline-flex rounded-full bg-stone-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700")));
      }
    });
  return page;
}

async function logout() {
  const session = state.session;
  saveSession(null);
  state.session = null;
  render();
  if (session?.refreshToken) {
    try {
      await request("/api/revoke", {
        method: "POST",
        auth: false,
        bearerToken: session.refreshToken,
      });
    } catch (error) {
      showNotice(`Signed out locally; the refresh token could not be revoked: ${error.message}`);
      return;
    }
  }
  showNotice("You're logged out. See you soon.");
}

function render() {
  state.route = readRoute();
  if (state.route.page === "settings" && !state.session?.user) {
    window.location.hash = "#/login";
    return;
  }

  const shell = el("div", "min-h-screen");
  shell.append(makeHeader());
  const main = el("main");
  let content;
  if (state.route.page === "login" || state.route.page === "register") {
    content = renderAuth(state.route.page);
  } else if (state.route.page === "settings") {
    content = renderSettings();
  } else if (state.route.page === "detail") {
    content = renderDetail();
  } else {
    content = renderFeed();
  }
  main.append(content);
  shell.append(main);
  const notice = el("div", `fixed bottom-5 left-1/2 z-20 -translate-x-1/2 rounded-2xl bg-stone-950 px-5 py-3 text-sm font-semibold text-white shadow-xl ${state.notice ? "" : "hidden"}`, state.notice);
  notice.id = "notice";
  notice.setAttribute("role", "status");
  notice.setAttribute("aria-live", "polite");
  shell.append(notice);
  app.replaceChildren(shell);
}

window.addEventListener("hashchange", () => {
  state.route = readRoute();
  render();
  if (state.route.page === "feed") loadFeed();
});

window.addEventListener("chirpy:session-expired", () => {
  state.session = null;
  showNotice("Your session expired. Please log in again.");
  render();
});

render();
loadFeed();
