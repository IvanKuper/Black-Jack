// Run: node --test   (no packages needed: the page is replaced by a small stand-in)
const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const code = fs.readFileSync(path.join(__dirname, "../app.js"), "utf8");

const element = () => ({
  on: {},
  style: { setProperty() {} },
  classList: { add() {}, remove() {} },
  children: [],
  dataset: {},
  addEventListener(type, fn) { this.on[type] = fn; },
  appendChild(c) { this.children.push(c); },
  setAttribute() {},
  scrollIntoView() {},
  querySelectorAll: () => [],
  set innerHTML(v) { this.children = []; },
});

// ranks: the cards in the order they are dealt (player, player, dealer, dealer, then draws)
function play(t, ranks, saved) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const els = {};
  const get = (id) => (els[id] ??= Object.assign(element(), { parentElement: element() }));
  const chips = [5, 25, 50, 100].map((v) => Object.assign(element(), { dataset: { value: String(v) } }));
  get("bet-panel").querySelectorAll = () => chips;
  const page = element();
  const store = saved ? { blackjack_state_v1: JSON.stringify(saved) } : {};
  const document = {
    getElementById: get,
    querySelectorAll: () => [],
    createElement: element,
    addEventListener: (type, fn) => (page.on[type] = fn),
  };
  const localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = v) };
  const rigged = code.replace("return deck.pop();", "return { rank: RIGGED.shift(), suit: 'x', color: 'black' };");
  assert.notStrictEqual(rigged, code);
  vm.runInNewContext(rigged, { document, localStorage, window: {}, setTimeout, clearTimeout, RIGGED: [...ranks] });
  return {
    store,
    text: (id) => get(id).textContent,
    disabled: (id) => get(id).disabled,
    cards: () => get("player-hand-el").children.length,
    click: (id) => get(id).on.click(),
    bet: (v) => chips.find((c) => c.dataset.value === String(v)).on.click(),
    key: (key, more) => page.on.keydown({ key, code: "Key" + key.toUpperCase(), target: { closest: () => null }, ...more }),
    // one tick per timer: each dealer step starts the next one
    wait: () => { for (let i = 0; i < 20; i++) t.mock.timers.tick(600); },
  };
}

const rounds = [
  ["higher hand wins", ["10", "9", "10", "8"], "$125"],
  ["lower hand loses", ["10", "7", "10", "8"], "$75"],
  ["equal hands push", ["10", "8", "10", "8"], "$100"],
  ["dealer over 21 loses", ["10", "3", "10", "6", "K"], "$125"],
  ["ace counts 1 when 11 is too much: A+5+10 is 16", ["A", "5", "10", "7", "10"], "$75", ["hit"]],
  ["two aces are 12, and 21 with a nine", ["A", "A", "10", "Q", "9"], "$125", ["hit"]],
  ["dealer stands on ace and six", ["10", "8", "A", "6", "4"], "$125"],
];
for (const [name, ranks, chips, moves = []] of rounds) {
  test(name, (t) => {
    const g = play(t, ranks);
    g.bet(25);
    g.click("deal-btn");
    moves.forEach((m) => g.click(m + "-btn"));
    g.click("stand-btn");
    g.wait();
    assert.strictEqual(g.text("chips-el"), chips);
  });
}

test("blackjack pays 3 to 2", (t) => {
  const win = play(t, ["A", "K", "10", "9"]);
  win.bet(50);
  win.click("deal-btn");
  assert.strictEqual(win.text("chips-el"), "$175");
});

test("two blackjacks push", (t) => {
  const g = play(t, ["A", "K", "A", "Q"]);
  g.bet(50);
  g.click("deal-btn");
  assert.strictEqual(g.text("chips-el"), "$100");
});

test("Reset Chips while the dealer plays: the old round does not take the new bet", (t) => {
  const g = play(t, ["10", "10", "5", "5", "5", "5", "5"]);
  g.bet(25);
  g.click("deal-btn");
  g.click("stand-btn");
  g.click("reset-btn");
  g.bet(50);
  g.wait();
  assert.strictEqual(g.text("chips-el"), "$100");
  assert.strictEqual(g.text("bet-el"), "$50");
});

test("a reload right after losing everything starts again with $100", (t) => {
  assert.strictEqual(play(t, [], { chips: 0, streak: 0 }).text("chips-el"), "$100");
});

test("losing everything and reloading keeps the sound off", (t) => {
  const g = play(t, [], { chips: 0, streak: 0, soundOn: false });
  g.click("sound-toggle-btn"); // off to on
  assert.strictEqual(JSON.parse(g.store.blackjack_state_v1).soundOn, true);
});

test("Double Down needs chips for the whole doubled bet", (t) => {
  const g = play(t, ["5", "5", "10", "9", "2"]);
  g.bet(50);
  g.bet(25);
  g.click("deal-btn");
  assert.strictEqual(g.disabled("double-btn"), true);
  g.key("d");
  assert.strictEqual(g.text("bet-el"), "$75");
  assert.strictEqual(g.cards(), 2);
});

test("Double Down with exactly enough chips", (t) => {
  const g = play(t, ["5", "6", "10", "9", "10"]);
  g.bet(50);
  g.click("deal-btn");
  g.click("double-btn");
  g.wait();
  assert.strictEqual(g.text("chips-el"), "$200");
});

test("keys: Ctrl+D and a held key do nothing, H works on a Hebrew layout", (t) => {
  const g = play(t, ["2", "3", "10", "10", "2", "2"]);
  g.bet(25);
  g.click("deal-btn");
  g.key("d", { ctrlKey: true });
  g.key("h", { repeat: true });
  assert.strictEqual(g.cards(), 2);
  g.key("י", { code: "KeyH" });
  assert.strictEqual(g.cards(), 3);
});
