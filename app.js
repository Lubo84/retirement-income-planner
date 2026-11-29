'use strict';

const periods = { year: 1, month: 12, fortnight: 26, week: 52 };
const periodLabels = { year: 'Yearly', month: 'Monthly', week: 'Weekly' };
const standards = {
  modest: { label: 'Modest', single: 36548, couple: 52690 },
  comfortable: { label: 'Comfortable', single: 56166, couple: 78998 }
};
const people = ['subject', 'partner'];
const samples = {
  subject: { Sex: 'Female', Age: 45, Salary: '96,000', EmployerContribution: 12, SuperannuationBalance: '70,000', RetirementAge: 67 },
  partner: { Sex: 'Male', Age: 45, Salary: '111,000', EmployerContribution: 12, SuperannuationBalance: '110,000', RetirementAge: 67 }
};
const expenses = [
  ['home-costs', 'Housing and utilities', 'Rent, rates, power, water and upkeep'],
  ['food', 'Food and groceries', 'Groceries, household supplies and meals out'],
  ['transport', 'Transport', 'Fuel, rego, servicing and public transport'],
  ['health', 'Health', 'Appointments, medicines and health cover'],
  ['insurance', 'Insurance', 'Home, contents and car cover'],
  ['leisure', 'Holidays and leisure', 'Regular trips, hobbies and entertainment'],
  ['personal', 'Personal and family', 'Clothing, gifts and family support'],
  ['other', 'Other ongoing spending', 'Subscriptions or costs you haven’t covered']
];
const money = new Intl.NumberFormat('en-AU', { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 });
const number = new Intl.NumberFormat('en-AU', { maximumFractionDigits: 2 });
const byId = id => document.getElementById(id);
const form = byId('projection-form');
const control = name => form.elements.namedItem(name);
const checked = name => control(name).value;
const choiceButtons = () => form.querySelectorAll('[data-choice]');
const candidates = {};
const workingValues = {};
const workingKeys = ['Salary', 'EmployerContribution', 'RetirementAge'];
let selectedChoice = '';
let appliedChoice = '';
let targetHousehold = 'single';

function estimateTakeHome(salary) {
  const taxBrackets = [
    [18200, 45000, 0.15],
    [45000, 135000, 0.30],
    [135000, 190000, 0.37],
    [190000, Infinity, 0.45]
  ];
  const incomeTax = taxBrackets.reduce((tax, [from, to, rate]) => {
    return tax + Math.max(0, Math.min(salary, to) - from) * rate;
  }, 0);
  const lowIncomeOffset = Math.max(0, 700
    - Math.max(0, Math.min(salary, 45000) - 37500) * 0.05
    - Math.max(0, salary - 45000) * 0.015);
  const medicare = Math.min(salary * 0.02, Math.max(0, salary - 28011) * 0.10);
  return salary - Math.max(0, incomeTax - lowIncomeOffset) - medicare;
}

function parseIncome(text) {
  const cleaned = text.trim().replace(/^\$\s*/, '');
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{0,2})?$/.test(cleaned)) return null;
  const amount = Number(cleaned.replaceAll(',', ''));
  return amount <= 10000000 ? amount : null;
}

function segment(name, value, label, selected) {
  return `<label><input type="radio" name="${name}" value="${value}"${selected ? ' checked' : ''}><span>${label}</span></label>`;
}

function addPerson(person) {
  const defaults = samples[person];
  const field = (key, label, attributes, unit = '') => {
    const id = person + key;
    return `<div><label class="label" for="${id}">${label}</label>
      <div class="input-wrap"><input id="${id}" name="${id}" value="${defaults[key]}" ${attributes} required>${unit}</div></div>`;
  };
  byId(person + '-fields').insertAdjacentHTML('beforeend', `<div class="field-grid">
    <fieldset><legend class="label">Gender</legend><div class="segmented">
      ${['Female', 'Male'].map(sex => segment(person + 'Sex', sex, sex, sex === defaults.Sex)).join('')}
    </div></fieldset>
    ${field('Age', 'Age', 'type="number" min="18" max="100"')}
    <div><label class="label" for="${person}Status">I am currently</label>
      <select id="${person}Status" name="${person}Status"><option value="working">Working</option><option value="retired">Retired</option></select></div>
    <div><label class="label" for="${person}Salary">Salary before tax</label>
      <div class="salary-input"><div class="currency"><span aria-hidden="true">$</span>
      <input id="${person}Salary" name="${person}Salary" inputmode="decimal" maxlength="14" value="${defaults.Salary}" required></div>
      <select name="${person}Period" aria-label="${person === 'subject' ? 'Your' : 'Partner’s'} salary frequency">
        ${Object.keys(periods).map(period => `<option value="${period}">per ${period}</option>`).join('')}
      </select></div></div>
    ${field('EmployerContribution', 'Employer super contributions', 'type="number" min="0" max="100" step="any"', '<span class="unit">%</span>')}
    ${field('SuperannuationBalance', 'Super balance', 'inputmode="decimal" maxlength="14"', '<span class="prefix" aria-hidden="true">$</span>')}
    ${field('RetirementAge', 'Retirement age', 'type="number" min="18" max="100"')}
  </div>`);
  byId('pay-fields').insertAdjacentHTML('beforeend', `<div id="${person}-pay">
    <label for="${person}Net" class="label">${person === 'subject' ? 'Your annual take-home pay' : 'Your partner’s annual take-home pay'}</label>
    <div class="currency"><span aria-hidden="true">$</span><input id="${person}Net" name="${person}Net" inputmode="decimal" maxlength="14" placeholder="Use salary above"></div>
    <p id="${person}-net-hint" class="hint"></p>
  </div>`);
}

function activePeople() {
  return checked('household') === 'couple' ? people : people.slice(0, 1);
}

function isRetired(person) {
  return control(person + 'Status').value === 'retired';
}

function salary(person) {
  if (isRetired(person)) return 0;
  const amount = parseIncome(control(person + 'Salary').value);
  return amount === null ? null : amount * periods[control(person + 'Period').value];
}

function syncPeople() {
  const couple = activePeople().length === 2;
  byId('partner-fields').hidden = !couple;
  byId('partner-fields').disabled = !couple;
  byId('partner-pay').hidden = !couple;
  byId('target-heading').textContent = couple ? 'We want to retire on' : 'I want to retire on';
  byId('target-scope').textContent = couple
    ? 'Choose how much you’d like to live on together each year in today’s dollars.'
    : 'Choose how much you’d like to live on each year in today’s dollars.';
  for (const person of people) {
    const retired = isRetired(person);
    const age = control(person + 'Age');
    age.min = retired ? 60 : 18;
    for (const key of ['Salary', 'Period', 'EmployerContribution', 'RetirementAge']) {
      control(person + key).disabled = retired;
    }
    if (retired && Number.isFinite(age.valueAsNumber)) {
      control(person + 'RetirementAge').value = age.value;
    }
  }
}

function present(annual) {
  if (!annual) return '—';
  const period = checked('display-period');
  return money.format(annual / periods[period]) + ' per ' + period;
}

function updateTarget() {
  const household = checked('household');
  for (const [key, standard] of Object.entries(standards)) {
    const annual = standard[household];
    candidates[key] = { annual, label: 'ASFA ' + standard.label };
    byId('target-' + key).textContent = money.format(annual);
    byId(key + '-comparison').textContent = present(annual);
  }
  byId('benchmark-note').textContent = checked('home') === 'yes'
    ? 'ASFA budgets assume you own your home outright in retirement.'
    : 'ASFA budgets assume home ownership. Add your own housing costs when working out expenses.';

  let total = 0;
  let budgetInvalid = false;
  for (const [id] of expenses) {
    const field = byId(id);
    const amount = parseIncome(field.value);
    const invalid = field.value.trim() !== '' && amount === null;
    field.toggleAttribute('aria-invalid', invalid);
    budgetInvalid ||= invalid;
    total += amount || 0;
  }
  byId('budget-error').hidden = !budgetInvalid;
  candidates.expenses = { annual: budgetInvalid ? 0 : Math.round(total * 12), label: 'Your rough expenses' };
  byId('expense-total').textContent = present(candidates.expenses.annual);

  const nets = activePeople().map(person => {
    const field = byId(person + 'Net');
    const gross = salary(person);
    const entered = parseIncome(field.value);
    const automatic = field.value.trim() === '';
    const invalid = !automatic && entered === null;
    field.toggleAttribute('aria-invalid', invalid);
    const estimated = gross === null ? null : Math.max(0, estimateTakeHome(gross));
    byId(person + '-net-hint').textContent = invalid ? 'Enter a valid annual amount.'
      : estimated === null ? 'Enter take-home pay here or add salary above.'
      : 'Leave blank to use ' + money.format(estimated) + ' estimated from salary.';
    return automatic ? estimated : entered;
  });
  const share = Number(checked('share'));
  const payAnnual = nets.includes(null) ? 0 : Math.round(nets.reduce((sum, net) => sum + net, 0) * share / 100);
  const payLabel = share + '% of take-home pay';
  candidates.pay = { annual: payAnnual, label: payLabel };
  byId('pay-caption').textContent = payLabel;
  byId('pay-total').textContent = present(payAnnual);

  const choice = candidates[selectedChoice];
  for (const button of choiceButtons()) {
    const key = button.dataset.choice;
    button.disabled = !candidates[key]?.annual;
    button.setAttribute('aria-pressed', String(key === selectedChoice && !button.disabled));
  }
  for (const key of ['expenses', 'pay']) {
    const card = byId(key + '-benchmark');
    card.hidden = !candidates[key].annual || !byId(key === 'expenses' ? 'budget-panel' : 'pay-panel').open;
    byId(key + '-comparison').textContent = present(candidates[key].annual);
  }
  byId('choice-label').textContent = choice?.annual ? choice.label : 'Choose an amount to try';
  byId('choice-value').hidden = !choice?.annual;
  byId('choice-value').textContent = choice?.annual ? present(choice.annual) : '';
  const showAnnual = choice?.annual && checked('display-period') !== 'year';
  byId('choice-annual').hidden = !showAnnual;
  byId('choice-annual').textContent = showAnnual ? money.format(choice.annual) + ' per year' : '';
  byId('apply-target').disabled = !choice?.annual;
  const custom = checked('target-kind') === 'custom';
  byId('custom-row').hidden = !custom;
  byId('custom').required = custom;
  byId('custom-source').hidden = !appliedChoice;
  byId('custom-source').textContent = appliedChoice;
}

function showExplorer(open, restoreFocus = true) {
  byId('explorer').hidden = !open;
  byId('open-explorer').setAttribute('aria-expanded', String(open));
  if (open) byId('explorer-title').focus();
  else if (restoreFocus) byId('open-explorer').focus();
}

for (const person of people) addPerson(person);
byId('period-options').innerHTML = Object.entries(periodLabels).map(([key, label]) =>
  segment('display-period', key, label, key === 'year')).join('');
byId('shares').innerHTML = [50, 60, 70, 80, 90, 100].map(share =>
  segment('share', share, share + '%', share === 70)).join('');
byId('benchmarks').innerHTML = Object.entries(standards).map(([key, standard]) => `
  <button type="button" class="benchmark" data-choice="${key}">
    <span>ASFA ${standard.label}</span><strong id="${key}-comparison"></strong>
    <small>${key === 'modest' ? 'Everyday essentials' : 'More room for travel and leisure'}</small>
  </button>`).join('') + ['expenses', 'pay'].map(key => `
  <button type="button" class="benchmark" data-choice="${key}" id="${key}-benchmark" hidden>
    <span>${key === 'expenses' ? 'Your rough expenses' : 'Your take-home pay target'}</span>
    <strong id="${key}-comparison"></strong>
  </button>`).join('');
for (const id of ['budget-panel', 'pay-panel']) byId(id).addEventListener('toggle', updateTarget);
byId('expense-fields').innerHTML = expenses.map(([id, label, hint]) => `<div>
  <label for="${id}" class="label">${label}</label>
  <div class="currency"><span aria-hidden="true">$</span><input id="${id}" name="${id}" inputmode="decimal" maxlength="14" aria-describedby="${id}-hint"><span class="unit">per month</span></div>
  <p id="${id}-hint" class="hint">${hint}</p></div>`).join('');

byId('open-explorer').addEventListener('click', () => showExplorer(byId('explorer').hidden));
byId('close-explorer').addEventListener('click', () => showExplorer(false));
byId('explorer').addEventListener('keydown', event => {
  if (event.key === 'Escape') showExplorer(false);
});
for (const button of choiceButtons()) {
  button.addEventListener('click', () => {
    selectedChoice = button.dataset.choice;
    updateTarget();
    byId('apply-target').focus();
  });
}
byId('apply-target').addEventListener('click', () => {
  const choice = candidates[selectedChoice];
  if (!choice?.annual) return;
  const kind = Object.hasOwn(standards, selectedChoice) ? selectedChoice : 'custom';
  const option = form.querySelector('[name="target-kind"][value="' + kind + '"]');
  option.checked = true;
  if (kind === 'custom') {
    byId('custom').value = number.format(choice.annual);
    byId('custom').setCustomValidity('');
    appliedChoice = 'From ' + choice.label.toLowerCase() + '.';
  }
  updateTarget();
  showExplorer(false, false);
  (kind === 'custom' ? byId('custom') : option).focus();
  byId('target-status').textContent = money.format(choice.annual) + ' per year applied.';
});

form.addEventListener('input', event => {
  event.target.setCustomValidity?.('');
  if (event.target.id === 'custom') appliedChoice = '';
  if (event.target.name === 'household' && targetHousehold !== checked('household')) {
    targetHousehold = checked('household');
    selectedChoice = '';
    if (appliedChoice) {
      byId('custom').value = '';
      appliedChoice = '';
    }
  }
  for (const person of people) {
    if (event.target.name !== person + 'Status') continue;
    if (isRetired(person)) {
      workingValues[person] = Object.fromEntries(workingKeys.map(key => [key, control(person + key).value]));
      control(person + 'Salary').value = '0';
      control(person + 'EmployerContribution').value = '0';
      const age = control(person + 'Age');
      if (Number.isFinite(age.valueAsNumber) && age.valueAsNumber < 60) age.value = 60;
    } else if (workingValues[person]) {
      for (const key of workingKeys) control(person + key).value = workingValues[person][key];
      delete workingValues[person];
    }
  }
  syncPeople();
  updateTarget();
});
form.addEventListener('focusout', event => {
  if (event.target.inputMode !== 'decimal' || event.target.type !== 'text') return;
  const value = parseIncome(event.target.value);
  if (value !== null) event.target.value = number.format(value);
});

function snapshot() {
  const fields = Array.from(form.querySelectorAll('input, select'), field => ({
    value: field.value, checked: field.checked
  }));
  return { fields, appliedChoice, selectedChoice, workingValues,
    open: ['explorer', 'budget-panel', 'pay-panel'].map(id => id === 'explorer' ? !byId(id).hidden : byId(id).open) };
}

function restore() {
  const saved = history.state?.aboutYou;
  const fields = form.querySelectorAll('input, select');
  if (saved?.fields?.length !== fields.length) return;
  fields.forEach((field, index) => {
    field.value = saved.fields[index].value;
    if (field.type === 'radio' || field.type === 'checkbox') field.checked = saved.fields[index].checked;
  });
  appliedChoice = saved.appliedChoice;
  selectedChoice = saved.selectedChoice;
  Object.assign(workingValues, saved.workingValues);
  targetHousehold = checked('household');
  byId('budget-panel').open = saved.open[1];
  byId('pay-panel').open = saved.open[2];
  if (saved.open[0]) {
    byId('explorer').hidden = false;
    byId('open-explorer').setAttribute('aria-expanded', 'true');
  }
}

byId('reset').addEventListener('click', () => {
  form.reset();
  for (const element of form.elements) element.setCustomValidity?.('');
  byId('budget-panel').open = false;
  byId('pay-panel').open = false;
  byId('target-status').textContent = '';
  selectedChoice = '';
  appliedChoice = '';
  for (const person of people) delete workingValues[person];
  targetHousehold = checked('household');
  history.replaceState(null, '');
  showExplorer(false, false);
  syncPeople();
  updateTarget();
  window.scrollTo(0, 0);
});

function requireValue(field, message) {
  field.setCustomValidity(message);
  field.reportValidity();
  return null;
}

function projectionUrl() {
  const targetKind = checked('target-kind');
  const custom = targetKind === 'custom';
  const annual = custom ? parseIncome(byId('custom').value) : candidates[targetKind].annual;
  if (!annual) return requireValue(byId('custom'), 'Enter an annual target above $0.');

  const url = new URL('https://hostplus.gbsau.com/supermodeller-v3/');
  const params = url.searchParams;
  params.set('enable', '1');
  params.set('lifeStage', '3');
  params.set('includePartner', String(checked('household') === 'couple'));
  params.set('homeOwner', String(checked('home') === 'yes'));
  for (const person of activePeople()) {
    const retired = isRetired(person);
    const age = control(person + 'Age');
    const retirement = control(person + 'RetirementAge');
    if (!retired && retirement.valueAsNumber < age.valueAsNumber) {
      const invalid = requireValue(retirement, 'Enter your current age or a later retirement age.');
      retirement.setCustomValidity('');
      return invalid;
    }
    const annualSalary = salary(person);
    if (annualSalary === null) return requireValue(control(person + 'Salary'), 'Enter a valid salary.');
    const balance = control(person + 'SuperannuationBalance');
    const balanceAmount = parseIncome(balance.value);
    if (balanceAmount === null) return requireValue(balance, 'Enter a valid super balance.');
    params.set(person + 'Age', age.value);
    params.set(person + 'Sex', checked(person + 'Sex'));
    params.set(person + 'Retired', String(retired));
    params.set(person + 'RetirementAge', retired ? age.value : retirement.value);
    params.set(person + 'Salary', String(Math.round(annualSalary)));
    params.set(person + 'SuperannuationBalance', String(balanceAmount));
    params.set(person + 'EmployerContribution', retired ? '0' : control(person + 'EmployerContribution').value);
  }
  params.set('retirementIncome', String(Math.round(annual)));
  params.set('disclaimerAccepted', String(byId('rpc-acknowledged').checked));
  params.set('navigatePage', 'yourRetirement');
  url.hash = '/yourRetirement';
  return url;
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const url = projectionUrl();
  if (!url) return;
  history.replaceState({ aboutYou: snapshot() }, '');
  window.location.assign(url.href);
});

restore();
syncPeople();
updateTarget();
