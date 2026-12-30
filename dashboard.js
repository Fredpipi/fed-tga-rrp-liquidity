"use strict";
(() => {
  const el = id => document.getElementById(id);
  const history = JSON.parse(el("series").textContent);
  const plot = el("plot");
  const buttons = document.querySelectorAll("button[data-months]");
  const end = new Date(history.at(-1)[0]);
  const signed = n => (n > 0 ? "+" : "") + n.toFixed(3);
  let rows, months = 12, selected, panels, left, right;
  const colors = ["net", "fed", "tga", "rrp"];

  function setRange(value) {
    months = value;
    buttons.forEach(b => b.setAttribute("aria-pressed", Number(b.dataset.months) === months));
    const cutoff = new Date(end);
    cutoff.setUTCMonth(end.getUTCMonth() - months, 1);
    const lastDay = new Date(Date.UTC(cutoff.getUTCFullYear(), cutoff.getUTCMonth() + 1, 0));
    cutoff.setUTCDate(Math.min(end.getUTCDate(), lastDay.getUTCDate()));
    const data = months ? history.filter(row => row[0] >= cutoff.toISOString().slice(0, 10)) : history;
    const first = data[0];
    rows = data.map(([date, net, fed, tga, rrp]) => ({
      date, time: Date.parse(date),
      values: [net / 1e6, (fed - first[2]) / 1000, (first[3] - tga) / 1000, (first[4] - rrp) / 1000],
    }));
    el("range").textContent = first[0] + " – " + rows.at(-1).date;
    el("base").textContent = "Since " + first[0];
    selected = rows.length - 1;
    render();
  }

  function draw(svg, width, height, indexes) {
    const isNet = indexes[0] === 0;
    const values = rows.flatMap(row => indexes.map(i => row.values[i]));
    const low = Math.min(...values), high = Math.max(...values);
    const pad = (high - low) * 0.06 || (isNet ? 0.001 : 1);
    const y = v => 13 + (high + pad - v) / (high - low + 2 * pad) * (height - 26);
    const bottom = height - 13;
    const markup = [];
    svg.setAttribute("height", height + 19);
    svg.setAttribute("viewBox", `0 0 ${width} ${height + 19}`);
    const grid = (v, label, zero = false) => {
      markup.push(`<path d="M${left} ${y(v)}H${right}" stroke="${zero ? "#9baaa8" : "#e1e6e1"}"/>
        <text x="${left - 8}" y="${y(v) + 4}" text-anchor="end">${label}</text>`);
    };
    if (isNet) {
      for (let i = 0; i <= 4; i++) {
        const v = low - pad + (high - low + pad * 2) * i / 4;
        grid(v, v.toFixed(high - low < 0.01 ? 4 : 3));
      }
    } else {
      grid(0, "0", true);
      for (const v of [high, low]) {
        if (Math.abs(y(v) - y(0)) > 16) grid(v, v.toFixed(Math.abs(v) < 10 ? 2 : 0));
      }
    }
    const count = Math.max(2, Math.floor((right - left) / 110));
    for (let i = 0; i <= count; i++) {
      const x = left + (right - left) * i / count;
      const stamp = rows[0].time + (rows.at(-1).time - rows[0].time) * i / count;
      const iso = new Date(stamp).toISOString();
      const label = months && months <= 6 ? iso.slice(5, 10) : iso.slice(0, 7);
      markup.push(`<path d="M${x} 13V${bottom}" stroke="#edf0eb"/>`);
      if (!isNet) markup.push(`<text x="${x}" y="${height + 9}" text-anchor="middle">${label}</text>`);
    }
    for (const i of indexes) {
      const points = rows.map(r => `${r.x.toFixed(2)},${y(r.values[i]).toFixed(2)}`).join(" ");
      if (isNet) {
        markup.push(`<defs><linearGradient id="wash" x2="0" y2="1"><stop stop-color="#007a6a" stop-opacity=".16"/><stop offset="1" stop-color="#007a6a" stop-opacity=".01"/></linearGradient></defs>
          <polygon points="${left},${bottom} ${points} ${right},${bottom}" fill="url(#wash)"/>`);
      }
      markup.push(`<polyline points="${points}" fill="none" stroke="var(--${colors[i]})"
        stroke-width="${isNet ? 2.3 : 1.8}" stroke-linejoin="round"/>`);
    }
    markup.push(`<g><path d="M0 9V${bottom}" stroke="#637572" stroke-dasharray="3 3"/>`,
      ...indexes.map(i => `<circle r="4" fill="var(--${colors[i]})" stroke="white" stroke-width="1.5"/>`), "</g>");
    svg.innerHTML = markup.join("");
    const marker = svg.lastElementChild;
    return row => {
      marker.setAttribute("transform", `translate(${row.x},0)`);
      indexes.forEach((i, j) => marker.children[j + 1].setAttribute("cy", y(row.values[i])));
    };
  }

  function inspect(i) {
    selected = Math.max(0, Math.min(i, rows.length - 1));
    const row = rows[selected];
    const [net, fed, tga, rrp] = row.values;
    el("selected").textContent = row.date;
    el("level").textContent = net.toFixed(6) + "T  ·  " + signed((net - rows[0].values[0]) * 1000) + "B";
    el("fed").textContent = signed(fed);
    el("tga").textContent = signed(tga);
    el("rrp").textContent = signed(rrp);
    panels.forEach(move => move(row));
  }

  function render() {
    const width = plot.clientWidth;
    left = 48;
    right = width - 27;
    const duration = rows.at(-1).time - rows[0].time || 1;
    for (const r of rows) r.x = left + (right - left) * (r.time - rows[0].time) / duration;
    panels = [draw(el("net"), width, width < 600 ? 195 : 246, [0]),
              draw(el("drivers"), width, width < 600 ? 140 : 164, [1, 2, 3])];
    inspect(selected);
  }

  function pointer(event) {
    const x = event.clientX - plot.getBoundingClientRect().left;
    let i = rows.findIndex(r => r.x >= x);
    if (i < 0) i = rows.length - 1;
    if (i && x - rows[i - 1].x < rows[i].x - x) i--;
    inspect(i);
  }
  buttons.forEach(b => b.addEventListener("click", () => setRange(Number(b.dataset.months))));
  plot.addEventListener("pointerdown", pointer);
  plot.addEventListener("pointermove", pointer);
  plot.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") inspect(rows.length - 1); });
  plot.addEventListener("keydown", e => {
    const positions = { ArrowLeft: selected - 1, ArrowRight: selected + 1, Home: 0, End: rows.length - 1 };
    if (Object.hasOwn(positions, e.key)) {
      e.preventDefault();
      inspect(positions[e.key]);
    }
  });
  el("interactive").hidden = false;
  try {
    setRange(months);
    window.addEventListener("resize", render);
    el("fallback").hidden = true;
  } catch (error) {
    el("interactive").hidden = true;
    console.error(error);
  }
})();
