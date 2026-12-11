// The page: one box for the URL, the list of tables, and the chart of the chosen one.
// All the work (download, reading tables, drawing) is done by the server; this file
// only asks for it and shows the answer. Text from Wikipedia is always set with
// textContent, never as HTML.

const $ = (id) => document.getElementById(id);
const form = $('find-form');
const input = $('url');
const findButton = $('find');
const urlError = $('url-error');
const status = $('status');

/** The last "Find tables" answer, the table being shown, and its last chart. */
let page = null;
let currentTable = null;
let currentChart = null;

async function callServer(path, init) {
  let response;
  try {
    response = await fetch(path, init);
  } catch {
    throw new Error('Could not reach the program. Is it still running in the terminal?');
  }
  const body = await response.json();
  if (!response.ok) throw new Error(body.error);
  return body;
}

function showError(message) {
  urlError.textContent = `⚠ ${message}`;
  urlError.hidden = false;
  input.setAttribute('aria-invalid', 'true');
  status.textContent = '';
}

function clearError() {
  urlError.hidden = true;
  urlError.textContent = '';
  input.removeAttribute('aria-invalid');
}

input.addEventListener('input', clearError);

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearError();
  if (!input.checkValidity()) {
    showError('Enter the full address of the article, starting with https://');
    input.focus();
    return;
  }

  findButton.disabled = true;
  status.textContent = 'Downloading the article and looking for tables…';
  $('tables-section').hidden = true;
  $('chart-section').hidden = true;
  try {
    page = await callServer(`/api/tables?url=${encodeURIComponent(input.value)}`);
    showTables();
  } catch (error) {
    showError(error.message);
  } finally {
    findButton.disabled = false;
  }
});

function showTables() {
  $('page-title').textContent = page.title;
  const list = $('tables');
  list.replaceChildren();

  for (const table of page.tables) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'table-button';
    button.setAttribute('aria-pressed', 'false');
    button.dataset.index = table.index;

    const name = document.createElement('span');
    name.className = 'table-name';
    name.textContent = table.name;

    const details = [`${table.rowCount} row${table.rowCount === 1 ? '' : 's'}`];
    if (table.section && table.section !== table.name) details.push(`section “${table.section}”`);
    if (table.columns.length === 0) details.push('no numeric column, cannot be drawn');
    const meta = document.createElement('span');
    meta.className = 'table-meta';
    meta.textContent = details.join(' · ');

    button.append(name, meta);
    button.disabled = table.columns.length === 0;
    button.addEventListener('click', () => chooseTable(table));

    const item = document.createElement('li');
    item.append(button);
    list.append(item);
  }

  $('tables-section').hidden = false;
  const drawable = page.tables.filter((table) => table.columns.length > 0);
  status.textContent = `Found ${page.tables.length} table${page.tables.length === 1 ? '' : 's'}.`
    + (drawable.length === 1 ? ' Only one can be drawn, so it is drawn below.' : ' Choose one to draw it.');
  if (drawable.length === 1) chooseTable(drawable[0]);
}

function chooseTable(table) {
  currentTable = table;
  for (const button of document.querySelectorAll('.table-button')) {
    button.setAttribute('aria-pressed', String(Number(button.dataset.index) === table.index));
  }
  $('chart-heading').textContent = table.name;
  draw(table.defaultColumn);
}

function showColumns(selected) {
  const chips = $('columns');
  chips.replaceChildren();
  for (const column of currentTable.columns) {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip';
    chip.textContent = column.name;
    chip.setAttribute('aria-pressed', String(column.index === selected));
    chip.addEventListener('click', () => draw(column.index));
    chips.append(chip);
  }
}

async function draw(column) {
  const table = currentTable;
  status.textContent = 'Drawing the chart…';
  try {
    const chart = await callServer('/api/chart', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ title: page.title, table: table.data, column }),
    });
    if (table !== currentTable) return; // the user picked another table meanwhile

    currentChart = chart;
    const svg = new DOMParser().parseFromString(chart.svg, 'image/svg+xml').documentElement;
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', `Line chart of ${chart.columnName}, ${chart.plotted} values`);
    $('chart').replaceChildren(document.importNode(svg, true));

    showColumns(column);
    $('chart-section').hidden = false;
    status.textContent = `Chart of “${chart.columnName}” is ready.`;
  } catch (error) {
    status.textContent = `⚠ ${error.message}`;
  }
}

$('download').addEventListener('click', () => {
  if (!currentChart) return;
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([currentChart.svg], { type: 'image/svg+xml' }));
  link.download = currentChart.fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});
