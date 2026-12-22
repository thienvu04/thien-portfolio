'use strict';

const STORAGE_KEY = 'thien-portfolio-inventory-v1';
const DEFAULT_DEVICES = [
  { serial: 'DEMO-2401', model: 'Chromebook 311', room: 'Room 101', status: 'Deployed' },
  { serial: 'DEMO-2402', model: 'Chromebook 311', room: 'Room 101', status: 'Deployed' },
  { serial: 'DEMO-2403', model: 'Chromebook 511', room: 'Room 101', status: 'Ready' },
  { serial: 'DEMO-2404', model: 'Chromebook 511', room: 'Room 102', status: 'Deployed' },
  { serial: 'DEMO-2405', model: 'Chromebook 311', room: 'Room 102', status: 'In repair' },
  { serial: 'DEMO-2406', model: 'Latitude 3420', room: 'Computer Lab', status: 'Deployed' },
  { serial: 'DEMO-2407', model: 'Latitude 3420', room: 'Computer Lab', status: 'In repair' },
  { serial: 'DEMO-2408', model: 'Chromebook 311', room: 'Spare Cart', status: 'Ready' },
  { serial: 'DEMO-2409', model: 'Chromebook 511', room: 'Spare Cart', status: 'Ready' },
  { serial: 'DEMO-2410', model: 'Latitude 3420', room: 'Spare Cart', status: 'Ready' }
];

const search = document.querySelector('#device-search');
const roomFilter = document.querySelector('#device-room-filter');
const statusFilter = document.querySelector('#device-status-filter');
const rows = document.querySelector('#device-rows');
const results = document.querySelector('#device-results');
const form = document.querySelector('#device-form');
const serialInput = document.querySelector('#device-serial');
const serialHelp = document.querySelector('#device-serial-help');
const message = document.querySelector('#device-message');
const storageNote = document.querySelector('#device-storage-note');
const rooms = Array.from(form.elements.room.options, option => option.value);
const statuses = Array.from(form.elements.status.options, option => option.value);
const normalSerial = value => value.trim().toUpperCase();

function loadDevices() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (Array.isArray(saved)) {
      const valid = saved.every(device => device && typeof device.serial === 'string' &&
        typeof device.model === 'string' && rooms.includes(device.room) &&
        statuses.includes(device.status));
      const serials = new Set(valid ? saved.map(device => normalSerial(device.serial)) : []);
      if (valid && serials.size === saved.length) return saved;
    }
  } catch {
    storageNote.textContent = 'Browser storage is unavailable. Changes last until this page reloads.';
  }
  return [...DEFAULT_DEVICES];
}

let devices = loadDevices();

function saveDevices() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(devices));
  } catch {
    storageNote.textContent = 'Browser storage is unavailable. Changes last until this page reloads.';
  }
}

function renderDevices() {
  const query = search.value.trim().toLowerCase();
  const visible = devices.filter(device =>
    (!roomFilter.value || device.room === roomFilter.value) &&
    (!statusFilter.value || device.status === statusFilter.value) &&
    (device.serial.toLowerCase().includes(query) || device.model.toLowerCase().includes(query))
  );
  document.querySelector('#device-total').textContent = devices.length;
  document.querySelector('#device-ready').textContent = devices.filter(device => device.status === 'Ready').length;
  document.querySelector('#device-deployed').textContent = devices.filter(device => device.status === 'Deployed').length;
  document.querySelector('#device-repair').textContent = devices.filter(device => device.status === 'In repair').length;
  results.textContent = `${visible.length} of ${devices.length} devices shown`;
  const tableRows = visible.map(device => {
    const row = document.createElement('tr');
    const serial = document.createElement('th');
    serial.scope = 'row';
    serial.className = 'demo-serial';
    serial.textContent = device.serial;
    row.append(serial);
    for (const text of [device.model, device.room]) {
      row.insertCell().textContent = text;
    }
    const status = document.createElement('span');
    status.className = 'device-status';
    status.dataset.status = device.status;
    status.textContent = device.status;
    row.insertCell().append(status);
    return row;
  });
  if (!tableRows.length) {
    const row = document.createElement('tr');
    const cell = row.insertCell();
    cell.colSpan = 4;
    cell.textContent = 'No devices match these filters.';
    tableRows.push(row);
  }
  rows.replaceChildren(...tableRows);
}

function clearFilters() {
  search.value = '';
  roomFilter.value = '';
  statusFilter.value = '';
}

function setSerialError(text) {
  serialInput.setAttribute('aria-invalid', String(Boolean(text)));
  serialHelp.textContent = text || 'Use a fictional serial number.';
}

search.addEventListener('input', renderDevices);
roomFilter.addEventListener('change', renderDevices);
statusFilter.addEventListener('change', renderDevices);
document.querySelector('#device-clear').addEventListener('click', () => {
  clearFilters();
  renderDevices();
  search.focus();
});

serialInput.addEventListener('input', () => setSerialError(''));
form.addEventListener('submit', event => {
  event.preventDefault();
  message.textContent = '';
  const serial = normalSerial(serialInput.value);
  if (!/^[A-Z0-9][A-Z0-9-]{2,23}$/.test(serial)) {
    setSerialError('Enter 3–24 letters, numbers, or hyphens. Start with a letter or number.');
    serialInput.focus();
    return;
  }
  if (devices.some(device => normalSerial(device.serial) === serial)) {
    setSerialError(`${serial} is already in the inventory. Enter a unique serial number.`);
    serialInput.focus();
    return;
  }
  const model = form.elements.model.value.trim();
  if (!model) {
    message.textContent = 'Enter a device model.';
    form.elements.model.focus();
    return;
  }
  devices = [{ serial, model, room: form.elements.room.value, status: form.elements.status.value }, ...devices];
  saveDevices();
  form.reset();
  setSerialError('');
  clearFilters();
  renderDevices();
  message.textContent = `${serial} added to the inventory.`;
  serialInput.focus();
});

document.querySelector('#device-reset').addEventListener('click', () => {
  if (!window.confirm('Restore the original demo records and remove devices you added in this browser?')) return;
  devices = [...DEFAULT_DEVICES];
  saveDevices();
  clearFilters();
  renderDevices();
  message.textContent = 'Sample inventory restored.';
});

renderDevices();
document.querySelector('#device-demo').hidden = false;
