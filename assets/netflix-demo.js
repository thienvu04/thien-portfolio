'use strict';

const dashboard = document.querySelector('#netflix-demo');
const feedback = document.querySelector('#netflix-loading');
const controls = document.querySelector('#netflix-filters').elements;
const table = document.querySelector('#netflix-rows');
const pageStatus = document.querySelector('#netflix-page');
const previous = document.querySelector('#netflix-previous');
const next = document.querySelector('#netflix-next');
const number = new Intl.NumberFormat('en-US');
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 });
const pageSize = 10;
const firstYear = 2021;
let data;
let page = 0;

function matchingRecords(records, filters) {
  return records.filter(([id, year]) => {
    const [name, format, genre] = data.titles[id];
    return (
      (!filters.year || firstYear + year === Number(filters.year)) &&
      (!filters.genre || genre === Number(filters.genre)) &&
      (!filters.format || format === Number(filters.format)) &&
      (!filters.query || name.toLowerCase().includes(filters.query))
    );
  });
}

function rankedEntries(records) {
  const byTitle = new Map();
  for (const [id, , weeks, peak, firsts, hours = 0] of records) {
    const [name, , genre] = data.titles[id];
    const current = byTitle.get(id) || { name, genre, weeks: 0, peak: 11, firsts: 0, hours: 0 };
    current.weeks += weeks;
    current.peak = Math.min(current.peak, peak);
    current.firsts += firsts;
    current.hours += hours * 1000;
    byTitle.set(id, current);
  }
  return [...byTitle.values()];
}

function renderYearBars(records, yearFilter, isGlobal) {
  const chart = document.querySelector('#netflix-year-bars');
  const totals = Array(6).fill(0);
  for (const [, year, weeks, , , hours] of records) {
    totals[year] += isGlobal ? hours * 1000 : weeks;
  }
  const years = totals.map((total, year) => [firstYear + year, total])
    .filter(([year]) => !yearFilter || year === Number(yearFilter));
  const max = Math.max(1, ...years.map(([, total]) => total));
  document.querySelector('#netflix-chart-title').textContent =
    isGlobal ? 'Global viewing hours by year' : 'Top 10 appearances by year';
  chart.replaceChildren(...years.map(([year, total]) => {
    const row = document.createElement('div');
    row.className = 'demo-bar-row';
    const label = document.createElement('span');
    label.textContent = year;
    const bar = document.createElement('meter');
    bar.max = max;
    bar.value = total;
    bar.setAttribute('aria-label', `${year}: ${number.format(total)} ${isGlobal ? 'hours' : 'appearances'}`);
    const value = document.createElement('span');
    value.textContent = compact.format(total);
    row.append(label, bar, value);
    return row;
  }));
}

function createTitleRow(entry, isGlobal) {
  const row = document.createElement('tr');
  const title = document.createElement('th');
  title.scope = 'row';
  title.textContent = entry.name;
  row.append(title);
  row.insertCell().textContent = data.genres[entry.genre];
  const stats = [number.format(entry.weeks), `#${entry.peak}`, number.format(entry.firsts)];
  if (isGlobal) stats.push(compact.format(entry.hours));
  for (const stat of stats) {
    const cell = row.insertCell();
    cell.dataset.number = '';
    cell.textContent = stat;
  }
  return row;
}

function renderDashboard() {
  const market = controls.market.value;
  const isGlobal = market === 'global';
  const filters = {
    year: controls.year.value,
    genre: controls.genre.value,
    format: controls.format.value,
    query: controls.title.value.trim().toLowerCase()
  };
  const records = matchingRecords(data.charts[market] || [], filters);
  const entries = rankedEntries(records);
  const sort = controls.sort.value;
  entries.sort((a, b) => {
    const primary = sort === 'hours' ? b.hours - a.hours :
      sort === 'firsts' ? b.firsts - a.firsts : b.weeks - a.weeks;
    return primary || b.weeks - a.weeks || a.peak - b.peak || a.name.localeCompare(b.name);
  });

  document.querySelector('#netflix-titles').textContent = number.format(entries.length);
  document.querySelector('#netflix-weeks').textContent = number.format(entries.reduce((sum, entry) => sum + entry.weeks, 0));
  document.querySelector('#netflix-hours-metric').hidden = !isGlobal;
  document.querySelector('#netflix-hours').textContent = compact.format(entries.reduce((sum, entry) => sum + entry.hours, 0));
  document.querySelector('#netflix-firsts').textContent = number.format(entries.reduce((sum, entry) => sum + entry.firsts, 0));
  document.querySelector('#netflix-scope').textContent = isGlobal
    ? 'Global charts include viewing hours.'
    : `${data.markets[market]} charts report weekly rankings for films and TV.`;
  document.querySelector('#netflix-hours-column').hidden = !isGlobal;
  renderYearBars(records, filters.year, isGlobal);

  const start = page * pageSize;
  const rows = entries.slice(start, start + pageSize).map(entry => createTitleRow(entry, isGlobal));
  if (!rows.length) {
    const row = document.createElement('tr');
    const cell = row.insertCell();
    cell.colSpan = isGlobal ? 6 : 5;
    cell.textContent = 'No titles match. Try a different search or clear the filters.';
    rows.push(row);
  }
  table.replaceChildren(...rows);
  pageStatus.textContent = entries.length
    ? `Showing ${start + 1}–${Math.min(start + pageSize, entries.length)} of ${entries.length}`
    : '0 results';
  previous.disabled = page === 0;
  next.disabled = start + pageSize >= entries.length;
}

function applyMarket() {
  const isGlobal = controls.market.value === 'global';
  controls.sort.options.namedItem('netflix-sort-hours').disabled = !isGlobal;
  if (!isGlobal && controls.sort.value === 'hours') controls.sort.value = 'weeks';
}

function options(select, entries) {
  for (const [value, label] of entries) {
    select.add(new Option(label, value));
  }
}

async function startDashboard() {
  try {
    const json = await fetch('assets/netflix-top-10.json');
    if (!json.ok) throw new Error(`Data request returned ${json.status}`);
    data = await json.json();
    options(controls.market, Object.entries(data.markets));
    options(controls.genre, data.genres.map((genre, index) => [index, genre]));
    renderDashboard();
    feedback.hidden = true;
    dashboard.hidden = false;
  } catch {
    feedback.textContent = 'The dashboard data could not load. Reload the page to try again.';
  }
}

controls.market.addEventListener('change', applyMarket);
for (const name of ['market', 'year', 'genre', 'format', 'sort', 'title']) {
  controls[name].addEventListener(name === 'title' ? 'input' : 'change', () => {
    page = 0;
    renderDashboard();
  });
}
document.querySelector('#netflix-filters').addEventListener('submit', event => event.preventDefault());
document.querySelector('#netflix-clear').addEventListener('click', () => {
  document.querySelector('#netflix-filters').reset();
  applyMarket();
  controls.sort.value = 'hours';
  page = 0;
  renderDashboard();
  controls.title.focus();
});
previous.addEventListener('click', () => {
  page -= 1;
  renderDashboard();
});
next.addEventListener('click', () => {
  page += 1;
  renderDashboard();
});

startDashboard();
