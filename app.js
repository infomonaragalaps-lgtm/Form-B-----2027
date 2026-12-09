const WEB_APP_EXEC_URL = 'https://script.google.com/macros/s/AKfycbxy5pceCvwy7r6xInrBjOUYkVZFaqYQxuQuXYaBgXrHoRQ0_bxQx1__Zf9zI0a5AUgM/exec';
const profileKeys = ['district', 'dsDivision', 'gnDivision', 'village', 'totalFamilies', 'totalPopulation', 'officerInfo'];

let currentRecordCount = null;
let extraEntryCounter = 0;
let currentStep = 0;

document.addEventListener('DOMContentLoaded', () => {
  initProfileDefaults();
  bindEvents();
  setStep(0);
  loadRecordCount();
});

function initProfileDefaults() {
  document.getElementById('district').value = 'Monaragala';
  document.getElementById('dsDivision').value = 'Monaragala';

  const saved = localStorage.getItem('villageProfile2027');
  if (saved) {
    try {
      const p = JSON.parse(saved);
      profileKeys.forEach(k => {
        if (p[k] !== undefined && p[k] !== null && p[k] !== '') {
          document.getElementById(k).value = p[k];
        }
      });
      if (!document.getElementById('district').value) document.getElementById('district').value = 'Monaragala';
      if (!document.getElementById('dsDivision').value) document.getElementById('dsDivision').value = 'Monaragala';
      showSavedBanner(p);
    } catch (err) {
      console.error('LocalStorage parse error:', err);
    }
  }
}

function bindEvents() {
  document.getElementById('saveProfileBtn').addEventListener('click', saveProfileLocal);
  document.getElementById('editProfileBtn').addEventListener('click', editProfile);

  // External Previous / Next buttons & Compact Tabs (Steps 0 - 5)
  document.getElementById('prevStepBtn').addEventListener('click', () => {
    if (currentStep > 0) setStep(currentStep - 1);
  });

  document.getElementById('nextStepBtn').addEventListener('click', () => {
    if (currentStep === 0 && !validateStep0()) return;
    if (currentStep < 5) setStep(currentStep + 1);
  });

  document.querySelectorAll('.compact-tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = parseInt(btn.dataset.stepTarget, 10);
      if (target > 0 && currentStep === 0 && !validateStep0()) return;
      setStep(target);
    });
  });

  // Q8 Public transport toggle
  document.querySelectorAll('input[name="publicTransport"]').forEach(radio => {
    radio.addEventListener('change', toggleTransportDistance);
  });

  // Q10 structure checkboxes
  document.querySelectorAll('#structGroup input[type="checkbox"]').forEach(cb => {
    cb.addEventListener('change', updateQ9DynamicFields);
  });

  document.getElementById('addQ9EntryBtn').addEventListener('click', addExtraQ9Entry);

  // Q11 -> Q12 & Q13 (Severe water shortage + dynamic rows)
  const severeWaterCb = document.getElementById('severeWaterShortageCb');
  if (severeWaterCb) {
    severeWaterCb.addEventListener('change', toggleSevereWaterShortage);
  }
  document.getElementById('q12NoWaterFamilies').addEventListener('input', () => {
    renderPeopleRows({
      countInputId: 'q12NoWaterFamilies',
      cardId: 'q13NoWaterPeopleCard',
      containerId: 'q13NoWaterPeopleRowsContainer',
      nameClass: 'water-person-name',
      phoneClass: 'water-person-phone',
      phonePlaceholder: 'දුරකථන අංකය'
    });
  });

  // Q14 -> Tanks
  document.getElementById('hasTanks').addEventListener('change', toggleTankDetails);

  // Q15 -> Q16 & Q17 (No electricity + dynamic rows)
  document.getElementById('hasNoElectricity').addEventListener('change', toggleElectricityList);
  document.getElementById('q16NoElectricityFamilies').addEventListener('input', () => {
    renderPeopleRows({
      countInputId: 'q16NoElectricityFamilies',
      cardId: 'q17NoElectricityPeopleCard',
      containerId: 'q17NoElectricityPeopleRowsContainer',
      nameClass: 'elec-person-name',
      phoneClass: 'elec-person-phone',
      phonePlaceholder: 'දුරකථන අංකය'
    });
  });

  // Q18 -> Street lights
  document.getElementById('streetLightNeed').addEventListener('change', toggleStreetLightDetails);

  // External Submit button triggers form submission cleanly
  document.getElementById('externalSubmitBtn').addEventListener('click', () => {
    const form = document.getElementById('surveyForm');
    if (typeof form.requestSubmit === 'function') {
      form.requestSubmit();
    } else {
      form.dispatchEvent(new Event('submit', { cancelable: true }));
    }
  });

  document.getElementById('surveyForm').addEventListener('submit', submitForm);
}

function setStep(stepIndex) {
  const steps = document.querySelectorAll('.wizard-step');
  if (stepIndex < 0 || stepIndex >= steps.length) return;

  currentStep = stepIndex;
  steps.forEach((sec, idx) => {
    sec.style.display = (idx === stepIndex) ? 'block' : 'none';
  });

  document.querySelectorAll('.compact-tab-btn').forEach((btn, idx) => {
    btn.classList.toggle('active', idx === stepIndex);
  });

  const percent = Math.round(((stepIndex + 1) / steps.length) * 100);
  const progressBar = document.getElementById('wizardProgressBar');
  const percentText = document.getElementById('progressPercentText');
  const badge = document.getElementById('stepCounterBadge');

  if (progressBar) progressBar.style.width = `${percent}%`;
  if (percentText) percentText.innerText = `${percent}%`;
  if (badge) badge.innerText = `කොටස ${String(stepIndex + 1).padStart(2, '0')} / ${String(steps.length).padStart(2, '0')}`;

  const prevBtn = document.getElementById('prevStepBtn');
  const nextBtn = document.getElementById('nextStepBtn');
  const submitBtn = document.getElementById('externalSubmitBtn');

  if (prevBtn) prevBtn.style.display = (stepIndex > 0) ? 'inline-flex' : 'none';
  if (nextBtn) nextBtn.style.display = (stepIndex < steps.length - 1) ? 'inline-flex' : 'none';
  if (submitBtn) submitBtn.style.display = (stepIndex === steps.length - 1) ? 'inline-flex' : 'none';

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function validateStep0() {
  const district = document.getElementById('district').value.trim();
  const dsDivision = document.getElementById('dsDivision').value.trim();
  const gnDivision = document.getElementById('gnDivision').value.trim();
  const village = document.getElementById('village').value.trim();
  const totalFamilies = document.getElementById('totalFamilies').value.trim();
  const officerInfo = document.getElementById('officerInfo').value.trim();

  if (!district || !dsDivision || !gnDivision || !village || !totalFamilies || !officerInfo) {
    showCustomAlert('කරුණාකර 01 කොටසේ අත්‍යවශ්‍ය (*) තොරතුරු සම්පූර්ණ කර ඊළඟ පියවරට යන්න.', 'danger');
    return false;
  }
  return true;
}
function showCustomAlert(message, type = 'success') {
  const icon = type === 'success' ? 'bi-check-circle-fill' : 'bi-exclamation-triangle-fill';
  const bgClass = type === 'success' ? 'alert-success border-success' : 'alert-danger border-danger';
  const alertHTML = `
    <div class="alert ${bgClass} border-2 shadow-sm alert-dismissible fade show fw-bold" role="alert">
      <i class="bi ${icon} me-2 fs-5"></i>${message}
      <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    </div>
  `;
  document.getElementById('alertContainer').innerHTML = alertHTML;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function saveProfileLocal() {
  const p = {};
  profileKeys.forEach(k => {
    p[k] = document.getElementById(k).value.trim();
  });
  if (!p.district) p.district = 'Monaragala';
  if (!p.dsDivision) p.dsDivision = 'Monaragala';

  if (!p.district || !p.gnDivision || !p.village || !p.officerInfo) {
    showCustomAlert('කරුණාකර 1, 3, 4 සහ 7 අත්‍යවශ්‍ය තොරතුරු ඇතුළත් කරන්න.', 'danger');
    return false;
  }
  localStorage.setItem('villageProfile2027', JSON.stringify(p));
  showSavedBanner(p);
  showCustomAlert('1–7 මූලික තොරතුරු මෙම දුරකථනයේ සාර්ථකව සුරකින ලදී.', 'success');
  return true;
}

function showSavedBanner(p) {
  document.getElementById('profileFields').style.display = 'block';
  document.getElementById('profileDisplay').style.display = 'block';
  document.getElementById('dispSummary').innerText = `${p.village} (${p.gnDivision}) - ${p.officerInfo}`;
}

function editProfile() {
  document.getElementById('profileFields').style.display = 'block';
  document.getElementById('profileDisplay').style.display = 'block';
  document.getElementById('village').focus();
}

function getSelectedPublicTransport() {
  const checked = document.querySelector('input[name="publicTransport"]:checked');
  return checked ? checked.value : '';
}

function toggleTransportDistance() {
  const val = getSelectedPublicTransport();
  document.getElementById('noTransportDistanceBox').style.display =
    (val === 'පොදු ප්‍රවාහනය නොමැත') ? 'block' : 'none';
}

function updateQ9DynamicFields() {
  const checkboxes = document.querySelectorAll('#structGroup input:checked');
  const q9Details = document.getElementById('q9Details');
  const container = document.getElementById('q9DynamicInputs');

  if (checkboxes.length === 0) {
    q9Details.style.display = 'none';
    container.innerHTML = '';
    return;
  }

  const existingVals = {};
  container.querySelectorAll('input').forEach(inp => {
    existingVals[inp.dataset.structName] = inp.value;
  });

  q9Details.style.display = 'block';
  container.innerHTML = '';

  checkboxes.forEach(cb => {
    const structName = cb.value;
    const labelText = cb.dataset.detailLabel;
    const placeholderText = cb.dataset.placeholder;
    const savedVal = existingVals[structName] || '';

    const div = document.createElement('div');
    div.className = 'mb-2';
    div.innerHTML = `
      <label class="form-label mt-1 text-dark">${structName} — ${labelText}</label>
      <input type="text" class="form-control q9-dynamic-input" data-struct-name="${structName}" value="${escapeHtmlAttr(savedVal)}" placeholder="${placeholderText}">
    `;
    container.appendChild(div);
  });
}

function addExtraQ9Entry() {
  extraEntryCounter += 1;
  const extraContainer = document.getElementById('q9ExtraEntries');
  const card = document.createElement('div');
  card.className = 'extra-entry-card';
  card.dataset.entryId = extraEntryCounter;

  card.innerHTML = `
    <div class="extra-entry-header">
      <span><i class="bi bi-plus-square-dotted me-1"></i>අමතර ඉදිකිරීම / මාර්ගය #${extraEntryCounter}</span>
      <button type="button" class="btn btn-sm btn-outline-danger py-0 px-2 remove-extra-btn" title="ඉවත් කරන්න">
        <i class="bi bi-trash3-fill"></i>
      </button>
    </div>

    <label class="form-label mt-1">ඉදිකිරීම් වර්ගය:</label>
    <select class="form-select extra-q9-type">
      <option value="">-- තෝරන්න --</option>
      <option value="1. සපත්තු පාලම්">1. සපත්තු පාලම්</option>
      <option value="2. බෝක්කු">2. බෝක්කු</option>
      <option value="3. කල්වට් බෝක්කු">3. කල්වට් බෝක්කු</option>
      <option value="4. පාලම්">4. පාලම්</option>
      <option value="5. පැති බැමි / කාණු පද්ධති">5. පැති බැමි / කාණු පද්ධති</option>
      <option value="6. ඒදඬු">6. ඒදඬු</option>
      <option value="7. මාර්ග කාපට් / කොන්ක්‍රීට් කිරීම">7. මාර්ග කොන්ක්‍රීට්/කාපට්</option>
    </select>

    <label class="form-label">ගණන / දිග / විස්තරය:</label>
    <input type="text" class="form-control extra-q9-detail" placeholder="උදා: බෝක්කු 2ක් හෝ දිග මීටර් 200">

    <label class="form-label">මාර්ගයේ / ස්ථානයේ නම:</label>
    <input type="text" class="form-control extra-q9-road" placeholder="මාර්ගයේ නම සඳහන් කරන්න">

    <div class="row g-2">
      <div class="col-md-6">
        <label class="form-label">භාවිතා කරන පවුල් සංඛ්‍යාව:</label>
        <input type="number" class="form-control extra-q9-families" placeholder="උදා: 30">
      </div>
      <div class="col-md-6">
        <label class="form-label">දළ ඇස්තමේන්තු මුදල:</label>
        <select class="form-select extra-q9-cost">
          <option value="1. රු.මි 0.5 - අඩු">1. රු.මි 0.5 - අඩු</option>
          <option value="2. රු.මි 1.00 - 2.00">2. රු.මි 1.00 - 2.00</option>
          <option value="3. රු.මි 2.00 - 3.00">3. රු.මි 2.00 - 3.00</option>
          <option value="4. රු.මි 5.00 - වැඩි">4. රු.මි 5.00 - වැඩි</option>
        </select>
      </div>
    </div>
  `;

  card.querySelector('.remove-extra-btn').addEventListener('click', () => {
    card.remove();
  });

  extraContainer.appendChild(card);
}

function getExtraQ9Entries() {
  const cards = document.querySelectorAll('#q9ExtraEntries .extra-entry-card');
  const entries = [];

  cards.forEach((card, idx) => {
    const type = card.querySelector('.extra-q9-type').value.trim();
    const detail = card.querySelector('.extra-q9-detail').value.trim();
    const road = card.querySelector('.extra-q9-road').value.trim();
    const families = card.querySelector('.extra-q9-families').value.trim();
    const cost = card.querySelector('.extra-q9-cost').value.trim();

    if (type || detail || road || families) {
      entries.push({
        index: idx + 1,
        type,
        detail,
        road,
        families,
        cost
      });
    }
  });

  return entries;
}

function getQ9MeasurementsSummary() {
  const parts = [];
  document.querySelectorAll('.q9-dynamic-input').forEach(inp => {
    if (inp.value.trim() !== '') {
      parts.push(`${inp.dataset.structName}: ${inp.value.trim()}`);
    }
  });

  getExtraQ9Entries().forEach(item => {
    const info = [
      item.type || 'ඉදිකිරීම',
      item.detail ? `විස්තරය: ${item.detail}` : '',
      item.road ? `ස්ථානය: ${item.road}` : '',
      item.families ? `පවුල්: ${item.families}` : '',
      item.cost ? `ඇස්තමේන්තුව: ${item.cost}` : ''
    ].filter(Boolean).join(', ');
    parts.push(`[අමතර #${item.index}] ${info}`);
  });

  return parts.join(' | ');
}

function getAllQ9StructureTypes() {
  const checked = Array.from(document.querySelectorAll('#structGroup input:checked')).map(cb => cb.value);
  const extraTypes = getExtraQ9Entries().map(item => item.type).filter(Boolean);
  return Array.from(new Set([...checked, ...extraTypes])).join(', ');
}

function toggleSevereWaterShortage() {
  const cb = document.getElementById('severeWaterShortageCb');
  const box = document.getElementById('severeWaterShortageBox');
  const isChecked = cb ? cb.checked : false;

  box.style.display = isChecked ? 'block' : 'none';

  if (!isChecked) {
    document.getElementById('q12NoWaterFamilies').value = '';
    clearPeopleRows('q13NoWaterPeopleCard', 'q13NoWaterPeopleRowsContainer');
  } else {
    renderPeopleRows({
      countInputId: 'q12NoWaterFamilies',
      cardId: 'q13NoWaterPeopleCard',
      containerId: 'q13NoWaterPeopleRowsContainer',
      nameClass: 'water-person-name',
      phoneClass: 'water-person-phone',
      phonePlaceholder: 'දුරකථන අංකය'
    });
  }
}

function toggleElectricityList() {
  const val = document.getElementById('hasNoElectricity').value;
  const isNoElec = (val === 'විදුලිය නොමැති නිවාස ඇත');
  document.getElementById('noElectricityPeopleBox').style.display = isNoElec ? 'block' : 'none';

  if (!isNoElec) {
    document.getElementById('q16NoElectricityFamilies').value = '';
    clearPeopleRows('q17NoElectricityPeopleCard', 'q17NoElectricityPeopleRowsContainer');
  } else {
    renderPeopleRows({
      countInputId: 'q16NoElectricityFamilies',
      cardId: 'q17NoElectricityPeopleCard',
      containerId: 'q17NoElectricityPeopleRowsContainer',
      nameClass: 'elec-person-name',
      phoneClass: 'elec-person-phone',
      phonePlaceholder: 'දුරකථන අංකය'
    });
  }
}

function clearPeopleRows(cardId, containerId) {
  const card = document.getElementById(cardId);
  const container = document.getElementById(containerId);
  if (card) card.style.display = 'none';
  if (container) container.innerHTML = '';
}

function reindexPeopleRows(config) {
  const { countInputId, cardId, containerId, nameClass } = config;
  const countInput = document.getElementById(countInputId);
  const card = document.getElementById(cardId);
  const container = document.getElementById(containerId);
  const rows = container.querySelectorAll('.water-person-row');

  if (rows.length === 0) {
    if (countInput) countInput.value = '';
    if (card) card.style.display = 'none';
    return;
  }

  rows.forEach((row, idx) => {
    const numBadge = row.querySelector('.water-row-num');
    const nameInput = row.querySelector(`.${nameClass}`);
    if (numBadge) numBadge.innerText = String(idx + 1);
    if (nameInput) nameInput.placeholder = `${idx + 1}. නම ඇතුළත් කරන්න`;
  });

  if (countInput) countInput.value = String(rows.length);
  if (card) card.style.display = 'block';
}

function renderPeopleRows(config) {
  const { countInputId, cardId, containerId, nameClass, phoneClass, phonePlaceholder } = config;
  const countInput = document.getElementById(countInputId);
  const card = document.getElementById(cardId);
  const container = document.getElementById(containerId);

  let count = parseInt(countInput ? countInput.value : '', 10);
  if (isNaN(count) || count <= 0) {
    clearPeopleRows(cardId, containerId);
    return;
  }

  if (count > 200) {
    count = 200;
    countInput.value = '200';
  }

  const existingRows = [];
  container.querySelectorAll('.water-person-row').forEach(row => {
    existingRows.push({
      name: row.querySelector(`.${nameClass}`)?.value || '',
      phone: row.querySelector(`.${phoneClass}`)?.value || ''
    });
  });

  card.style.display = 'block';
  container.innerHTML = '';

  for (let i = 0; i < count; i++) {
    const savedName = existingRows[i] ? existingRows[i].name : '';
    const savedPhone = existingRows[i] ? existingRows[i].phone : '';

    const row = document.createElement('div');
    row.className = 'water-person-row';
    row.innerHTML = `
      <div class="water-row-num">${i + 1}</div>
      <div>
        <input type="text" class="form-control ${nameClass}" value="${escapeHtmlAttr(savedName)}" placeholder="${i + 1}. නම ඇතුළත් කරන්න">
      </div>
      <div>
        <input type="tel" class="form-control ${phoneClass}" value="${escapeHtmlAttr(savedPhone)}" placeholder="${escapeHtmlAttr(phonePlaceholder)}">
      </div>
      <button type="button" class="remove-row-x-btn" title="මෙම row එක ඉවත් කරන්න" aria-label="ඉවත් කරන්න">×</button>
    `;

    row.querySelector('.remove-row-x-btn').addEventListener('click', () => {
      row.remove();
      reindexPeopleRows(config);
    });

    container.appendChild(row);
  }
}

function getPeopleRowsSummary(containerId, nameClass, phoneClass) {
  const rows = document.querySelectorAll(`#${containerId} .water-person-row`);
  const lines = [];

  rows.forEach((row, idx) => {
    const name = row.querySelector(`.${nameClass}`)?.value.trim() || '';
    const phone = row.querySelector(`.${phoneClass}`)?.value.trim() || '';
    if (name || phone) {
      const contactPart = phone ? ` - ${phone}` : '';
      lines.push(`${idx + 1}. ${name}${contactPart}`);
    }
  });

  return lines.join('\n');
}

function escapeHtmlAttr(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function toggleTankDetails() {
  const val = document.getElementById('hasTanks').value;
  document.getElementById('tankDetailsBox').style.display = (val === 'තිබේ') ? 'block' : 'none';
}

function toggleStreetLightDetails() {
  const val = document.getElementById('streetLightNeed').value;
  document.getElementById('streetLightDetailsBox').style.display = (val === 'අවශ්‍යයි') ? 'block' : 'none';
}

function getStreetLightSummary() {
  const need = document.getElementById('streetLightNeed').value;
  if (need !== 'අවශ්‍යයි') {
    return need || 'අවශ්‍ය නැත';
  }
  const existing = document.getElementById('existingStreetLights').value.trim() || '0';
  const repair = document.getElementById('repairStreetLights').value.trim() || '0';
  const fresh = document.getElementById('newStreetLights').value.trim() || '0';
  return `අවශ්‍යයි (දැනට ඇති: ${existing}, අලුත්වැඩියා කළ යුතු: ${repair}, අලුතින් සවිකළ යුතු: ${fresh})`;
}

function getCheckedValues(groupId) {
  return Array.from(document.querySelectorAll(`#${groupId} input:checked`)).map(cb => cb.value).join(', ');
}
function formatLastApplicationNumber(baseCount) {
  if (typeof baseCount === 'number' && !isNaN(baseCount) && baseCount > 0) {
    const lastNum = String(baseCount).padStart(3, '0');
    return `2027-${lastNum}`;
  }
  return '2027-000';
}

function updateHeaderApplicationNumbers(baseCount) {
  const lastEl = document.getElementById('lastAppNumber');
  const nextHeaderEl = document.getElementById('nextAppNumberHeader');
  const totalEl = document.getElementById('totalCount');

  if (typeof baseCount === 'number' && !isNaN(baseCount) && baseCount >= 0) {
    if (lastEl) lastEl.innerText = formatLastApplicationNumber(baseCount);
    if (nextHeaderEl) nextHeaderEl.innerText = formatApplicationNumber(baseCount);
    if (totalEl) totalEl.innerText = baseCount;
  } else {
    if (lastEl) lastEl.innerText = '-';
    if (nextHeaderEl) nextHeaderEl.innerText = '2027-NEW';
    if (totalEl) totalEl.innerText = '-';
  }
}

function loadRecordCount() {
  return fetch(WEB_APP_EXEC_URL)
    .then(response => response.json())
    .then(data => {
      if (data.status === 'success') {
        const parsedCount = parseInt(data.count, 10);
        currentRecordCount = isNaN(parsedCount) ? 0 : parsedCount;
      } else {
        currentRecordCount = 0;
      }
      updateHeaderApplicationNumbers(currentRecordCount);
      return currentRecordCount;
    })
    .catch(err => {
      console.error('Count error:', err);
      updateHeaderApplicationNumbers(null);
      return currentRecordCount;
    });
}

function formatApplicationNumber(baseCount) {
  if (typeof baseCount === 'number' && !isNaN(baseCount) && baseCount >= 0) {
    const nextNum = String(baseCount + 1).padStart(3, '0');
    return `2027-${nextNum}`;
  }
  return '2027-NEW';
}

function showSuccessPopup(appNumber) {
  document.getElementById('nextAppNumber').innerText = appNumber;
  const modalEl = document.getElementById('successPopupModal');
  const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
  modal.show();
}

// Q27: කණ්ඩායම් 5 වෙන වෙනම keys විදියට ලබාගැනීම
function getQ27SeparateData() {
  const rows = document.querySelectorAll('#vulnerableGroupsList .vuln-row-card');
  const data = {};

  rows.forEach((row, idx) => {
    const num = idx + 1;
    const count = row.querySelector('.vuln-count')?.value.trim() || '';
    const support = row.querySelector('.vuln-support')?.value.trim() || '';
    data[`q27Group${num}Count`] = count;
    data[`q27Group${num}Support`] = support;
  });

  return data;
}

// Q30: ප්‍රමුඛතා 5 වෙන වෙනම keys + summary ලබාගැනීම
function getQ30PrioritiesData() {
  const rows = document.querySelectorAll('#priorityList .priority-row-card');
  const data = {};
  const summaryParts = [];

  rows.forEach((row, idx) => {
    const num = idx + 1;
    const need = row.querySelector('.prio-need')?.value.trim() || '';
    const families = row.querySelector('.prio-fam')?.value.trim() || '';
    data[`q30Priority${num}Need`] = need;
    data[`q30Priority${num}Families`] = families;

    if (need || families) {
      summaryParts.push(
        `0${num}. ${need || '-'}${families ? ` (පවුල්: ${families})` : ''}`
      );
    }
  });

  data.q30PrioritiesSummary = summaryParts.join(' | ');
  return data;
}

function submitForm(e) {
  e.preventDefault();
  if (!saveProfileLocal()) {
    setStep(0);
    return;
  }

  const btn = document.getElementById('externalSubmitBtn');
  const origBtnHtml = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>යොමු කරමින් පවතී...';

  const predictedAppNo = formatApplicationNumber(currentRecordCount);
  const q27Data = getQ27SeparateData();
  const q30Data = getQ30PrioritiesData();

  const payload = {
    applicationNo: predictedAppNo,

    // 01. ගමේ මූලික පරිපාලන හා ජන සංඛ්‍යා තොරතුරු (1–7)
    q1District: document.getElementById('district').value,
    q2DsDivision: document.getElementById('dsDivision').value,
    q3GnDivision: document.getElementById('gnDivision').value,
    q4Village: document.getElementById('village').value,
    q5TotalFamilies: document.getElementById('totalFamilies').value,
    q6TotalPopulation: document.getElementById('totalPopulation').value,
    q7OfficerInfo: document.getElementById('officerInfo').value,

    // 02. මාර්ග, පොදු ප්‍රවාහනය, ඉදිකිරීම්, ජලය, වැව් හා විදුලිය (8–22)
    q8PublicTransport: getSelectedPublicTransport(),
    q8TransportDistanceKm: document.getElementById('transportDistanceKm').value,
    q9RoadCondition: document.getElementById('roadCondition').value,
    q10StructureTypes: getAllQ9StructureTypes(),
    q10StructureMeasurements: getQ9MeasurementsSummary(),
    q10RoadName: document.getElementById('roadName').value,
    q10RoadFamilies: document.getElementById('roadFamilies').value,
    q10EstimatedCost: document.getElementById('estimatedCost').value,
    q11WaterSources: getCheckedValues('waterGroup'),
    q12NoWaterFamilies: document.getElementById('q12NoWaterFamilies').value,
    q13NoWaterPeopleList: getPeopleRowsSummary('q13NoWaterPeopleRowsContainer', 'water-person-name', 'water-person-phone'),
    q14HasTanks: document.getElementById('hasTanks').value,
    q14IrrigationNeeds: document.getElementById('irrigationNeeds').value,
    q15HasNoElectricity: document.getElementById('hasNoElectricity').value,
    q16NoElectricityFamilies: document.getElementById('q16NoElectricityFamilies').value,
    q17NoElectricityPeopleList: getPeopleRowsSummary('q17NoElectricityPeopleRowsContainer', 'elec-person-name', 'elec-person-phone'),
    q18StreetLightNeed: getStreetLightSummary(),
    q19ExistingStreetLights: document.getElementById('existingStreetLights').value,
    q20RepairStreetLights: document.getElementById('repairStreetLights').value,
    q21NewStreetLights: document.getElementById('newStreetLights').value,
    q22SignalStatus: document.getElementById('signalStatus').value,

    // 03. ගම තුළ පිහිටි පොදු ආයතන හා සේවා මධ්‍යස්ථාන (23–24)
    q23ExistingFacilities: getCheckedValues('facilityGroup'),
    q24MissingFacilities: document.getElementById('missingFacilities').value,

    // 04. ජීවනෝපාය, ආර්ථික තත්ත්වය හා කෘෂිකාර්මික අවශ්‍යතා (25–26)
    q25Livelihoods: getCheckedValues('livelihoodGroup'),
    q26AgriNeeds: getCheckedValues('agriNeedsGroup'),
    q26LivelihoodProposals: document.getElementById('livelihoodProposals').value,

    // 05. සෞඛ්‍ය, පෝෂණය, අධ්‍යාපනය හා සමාජ සුභසාධන දත්ත (27 — කණ්ඩායම් 5 වෙන වෙනම)
    ...q27Data,

    // 06. පාරිසරික තත්ත්වය, ආපදා අවදානම් සහ ප්‍රමුඛතා සංවර්ධන අවශ්‍යතා (28–31)
    q28Disasters: getCheckedValues('disasterGroup'),
    q29Organizations: getCheckedValues('orgGroup'),
    ...q30Data,
    q31SpecialNotes: document.getElementById('specialNotes').value
  };

  fetch(WEB_APP_EXEC_URL, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  })
  .then(() => {
    document.getElementById('surveyForm').reset();
    document.getElementById('noTransportDistanceBox').style.display = 'none';
    document.getElementById('q9Details').style.display = 'none';
    document.getElementById('q9DynamicInputs').innerHTML = '';
    document.getElementById('q9ExtraEntries').innerHTML = '';
    extraEntryCounter = 0;
    document.getElementById('severeWaterShortageBox').style.display = 'none';
    clearPeopleRows('q13NoWaterPeopleCard', 'q13NoWaterPeopleRowsContainer');
    document.getElementById('tankDetailsBox').style.display = 'none';
    document.getElementById('noElectricityPeopleBox').style.display = 'none';
    clearPeopleRows('q17NoElectricityPeopleCard', 'q17NoElectricityPeopleRowsContainer');
    document.getElementById('streetLightDetailsBox').style.display = 'none';

    btn.disabled = false;
    btn.innerHTML = origBtnHtml;

    setStep(0);
    showSuccessPopup(predictedAppNo);
    setTimeout(loadRecordCount, 1500);
  })
  .catch(err => {
    showCustomAlert(`දෝෂයක් සිදු විය: ${err.message}`, 'danger');
    btn.disabled = false;
    btn.innerHTML = origBtnHtml;
  });
}
