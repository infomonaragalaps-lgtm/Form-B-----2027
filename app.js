const WEB_APP_EXEC_URL = 'https://script.google.com/macros/s/AKfycbxy5pceCvwy7r6xInrBjOUYkVZFaqYQxuQuXYaBgXrHoRQ0_bxQx1__Zf9zI0a5AUgM/exec';
const profileKeys = ['district', 'dsDivision', 'gnDivision', 'village', 'totalFamilies', 'totalPopulation', 'officerInfo'];

document.addEventListener('DOMContentLoaded', () => {
  initProfileDefaults();
  bindEvents();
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

  document.querySelectorAll('#structGroup input[type="checkbox"]').forEach(cb => {
    cb.addEventListener('change', updateQ9DynamicFields);
  });

  document.getElementById('noWaterFamilies').addEventListener('input', toggleNoWaterList);
  document.getElementById('hasTanks').addEventListener('change', toggleTankDetails);
  document.getElementById('hasNoElectricity').addEventListener('change', toggleElectricityList);
  document.getElementById('surveyForm').addEventListener('submit', submitForm);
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

function loadRecordCount() {
  fetch(WEB_APP_EXEC_URL)
    .then(response => response.json())
    .then(data => {
      if (data.status === 'success') {
        document.getElementById('totalCount').innerText = data.count;
      } else {
        document.getElementById('totalCount').innerText = '0';
      }
    })
    .catch(err => {
      console.error('Count error:', err);
      document.getElementById('totalCount').innerText = '-';
    });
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
  return true;
}

function showSavedBanner(p) {
  document.getElementById('profileFields').style.display = 'none';
  document.getElementById('profileDisplay').style.display = 'block';
  document.getElementById('dispSummary').innerText = `${p.village} (${p.gnDivision}) - ${p.officerInfo}`;
}

function editProfile() {
  document.getElementById('profileFields').style.display = 'block';
  document.getElementById('profileDisplay').style.display = 'none';
}

// Dynamic Q9 inputs based on selected checkboxes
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
      <input type="text" class="form-control q9-dynamic-input" data-struct-name="${structName}" value="${savedVal}" placeholder="${placeholderText}">
    `;
    container.appendChild(div);
  });
}

function getQ9MeasurementsSummary() {
  const inputs = document.querySelectorAll('.q9-dynamic-input');
  const parts = [];
  inputs.forEach(inp => {
    if (inp.value.trim() !== '') {
      parts.push(`${inp.dataset.structName}: ${inp.value.trim()}`);
    }
  });
  return parts.join(' | ');
}

function toggleNoWaterList() {
  const count = parseInt(document.getElementById('noWaterFamilies').value, 10);
  const box = document.getElementById('noWaterPeopleBox');
  box.style.display = (!isNaN(count) && count > 0) ? 'block' : 'none';
}

function toggleTankDetails() {
  const val = document.getElementById('hasTanks').value;
  document.getElementById('tankDetailsBox').style.display = (val === 'තිබේ') ? 'block' : 'none';
}

function toggleElectricityList() {
  const val = document.getElementById('hasNoElectricity').value;
  document.getElementById('noElectricityPeopleBox').style.display = (val === 'විදුලිය නොමැති නිවාස ඇත') ? 'block' : 'none';
}

function getCheckedValues(groupId) {
  return Array.from(document.querySelectorAll(`#${groupId} input:checked`)).map(cb => cb.value).join(', ');
}

function submitForm(e) {
  e.preventDefault();
  if (!saveProfileLocal()) return;

  const btn = document.getElementById('submitBtn');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>යොමු කරමින් පවතී...';

  const payload = {
    district: document.getElementById('district').value,
    dsDivision: document.getElementById('dsDivision').value,
    gnDivision: document.getElementById('gnDivision').value,
    village: document.getElementById('village').value,
    totalFamilies: document.getElementById('totalFamilies').value,
    totalPopulation: document.getElementById('totalPopulation').value,
    officerInfo: document.getElementById('officerInfo').value,
    roadCondition: document.getElementById('roadCondition').value,
    structureTypes: getCheckedValues('structGroup'),
    structureMeasurements: getQ9MeasurementsSummary(),
    roadName: document.getElementById('roadName').value,
    roadFamilies: document.getElementById('roadFamilies').value,
    estimatedCost: document.getElementById('estimatedCost').value,
    waterSources: getCheckedValues('waterGroup'),
    noWaterFamilies: document.getElementById('noWaterFamilies').value,
    noWaterPeopleList: document.getElementById('noWaterPeopleList').value,
    hasTanks: document.getElementById('hasTanks').value,
    irrigationNeeds: document.getElementById('irrigationNeeds').value,
    hasNoElectricity: document.getElementById('hasNoElectricity').value,
    noElectricityPeopleList: document.getElementById('noElectricityPeopleList').value,
    electricityNeeds: document.getElementById('electricityNeeds').value,
    signalStatus: document.getElementById('signalStatus').value,
    existingFacilities: getCheckedValues('facilityGroup'),
    missingFacilities: document.getElementById('missingFacilities').value,
    disasters: getCheckedValues('disasterGroup'),
    priorities: document.getElementById('priorities').value,
    notes: document.getElementById('notes').value,
    dangerousPlaces: document.getElementById('dangerousPlaces').value,
    govUncultivatedLand: document.getElementById('govUncultivatedLand').value,
    privateUncultivatedLand: document.getElementById('privateUncultivatedLand').value
  };

  fetch(WEB_APP_EXEC_URL, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  })
  .then(() => {
    showCustomAlert('තොරතුරු සාර්ථකව ඇතුළත් විය!', 'success');
    document.getElementById('surveyForm').reset();
    document.getElementById('q9Details').style.display = 'none';
    document.getElementById('q9DynamicInputs').innerHTML = '';
    document.getElementById('noWaterPeopleBox').style.display = 'none';
    document.getElementById('tankDetailsBox').style.display = 'none';
    document.getElementById('noElectricityPeopleBox').style.display = 'none';

    btn.disabled = false;
    btn.innerHTML = '<i class="bi bi-send-fill me-2"></i>තොරතුරු යොමු කරන්න';
    setTimeout(loadRecordCount, 1500);
  })
  .catch(err => {
    showCustomAlert('දෝෂයක් සිදු විය: ' + err.message, 'danger');
    btn.disabled = false;
    btn.innerHTML = '<i class="bi bi-send-fill me-2"></i>තොරතුරු යොමු කරන්න';
  });
}
