(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  const { cabins, extras, maxNights, estimate, today, shift, distance, validDate, nextOpening, bookingWindow } = TerraStay;
  const icon = name => `<svg class="ic" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  const money = value => '₹' + value.toLocaleString('en-IN');
  const prettyDate = date => new Date(date).toLocaleDateString('en-GB', {
    timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric'
  });
  const count = (num, noun) => `${num} ${noun}${num === 1 ? '' : 's'}`;
  const padded = num => String(num).padStart(2, '0');
  const photo = (cabin, card = false) =>
    'assets/images/' + (card && cabin.id === 'wayanad' ? 'deck' : cabin.id) + '.webp';

  // Navigation and manual galleries. No timed transitions interrupt reading.
  const menu = $('.menu-toggle');
  function showMenu(open) {
    $('#nav').classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    menu.innerHTML = icon(open ? 'close' : 'menu');
  }
  menu.onclick = () => {
    const open = menu.getAttribute('aria-expanded') !== 'true';
    showMenu(open);
    if (open) $('#nav a').focus({ preventScroll: true });
  };
  document.addEventListener('click', event => {
    if ($('#nav').classList.contains('open') && !event.composedPath().includes(menu)) showMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && $('#nav').classList.contains('open')) {
      showMenu(false);
      menu.focus();
    }
  });
  document.addEventListener('focusin', event => {
    if ($('#nav').classList.contains('open') && !event.target.closest('.masthead')) showMenu(false);
  });
  window.matchMedia('(min-width: 901px)').addEventListener('change', () => showMenu(false));

  const month = Number(today().slice(5, 7));
  const season = month <= 2 || month === 12 ? 'Winter' : month <= 5 ? 'Summer' : month <= 9 ? 'Monsoon' : 'Autumn';
  $('#season').textContent = season + ' stays now open';

  let hero = 0;
  function advance(step) {
    hero = (hero + step + cabins.length) % cabins.length;
    all('.scenery img').forEach((image, i) => {
      image.classList.toggle('active', i === hero);
      image.setAttribute('aria-hidden', String(i !== hero));
    });
    $('#slide-number').textContent = padded(hero + 1);
    $('.track').style.setProperty('--index', hero);
    $('#caption').textContent = cabins[hero].name + ', ' + cabins[hero].location;
  }
  all('[data-slide]').forEach(btn => btn.onclick = () => advance(Number(btn.dataset.slide)));
  $('#hero-link').onclick = () => selectCabin(cabins[hero].id);
  let start;
  $('.hero').addEventListener('touchstart', event => { start = event.touches[0]; }, { passive: true });
  $('.hero').addEventListener('touchend', event => {
    if (!start || event.changedTouches.length !== 1) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.8) advance(dx > 0 ? -1 : 1);
    start = null;
  });

  $('.filters').innerHTML = ['All cabins', ...cabins.map(c => c.location)].map((place, i) =>
    `<button type="button" aria-pressed="${i === 0}">${place}</button>`).join('');
  $('.cards').innerHTML = cabins.map(c => `
    <article class="card" data-id="${c.id}">
      <div class="card-photo">
        <img src="${photo(c, true)}" alt="${c.alt}" loading="lazy">
        <span>${icon('pin')}${c.location}</span>
      </div>
      <div class="details">
        <div class="card-top">
          <h3>${c.name}</h3>
          <span>${icon('mountain')}${c.elevation} m</span>
        </div>
        <p>${c.description}</p>
        <ul class="amenities">
          <li>${icon('guests')}Up to ${c.capacity} guests</li>
          <li>${icon('wifi')}Wi-Fi</li>
          <li>${icon(c.icon)}${c.feature}</li>
        </ul>
        <div class="card-bottom">
          <span><strong>${money(c.rate)}</strong> / night</span>
          <a href="#plan" class="card-plan" aria-label="Plan a stay at ${c.name}">Plan a stay ${icon('diagonal')}</a>
        </div>
      </div>
    </article>`).join('');
  all('.card-plan').forEach(link => link.onclick = () => selectCabin(link.closest('article').dataset.id));
  all('.filters button').forEach((button, i, buttons) => {
    button.onclick = () => {
      buttons.forEach(btn => btn.setAttribute('aria-pressed', String(button === btn)));
      $('.cards').classList.toggle('single', i !== 0);
      all('.card').forEach((card, j) => { card.hidden = i !== 0 && i - 1 !== j; });
      $('#results').textContent = i === 0 ? 'All three cabins shown.' : 'Showing ' + cabins[i - 1].name;
    };
  });

  all('.exp-row button').forEach((button, i, buttons) => {
    button.onclick = () => {
      const expand = button.getAttribute('aria-expanded') !== 'true';
      buttons.forEach(btn => {
        const selected = btn === button && expand;
        btn.setAttribute('aria-expanded', String(selected));
        btn.querySelector('.toggle use').setAttribute('href', selected ? '#i-minus' : '#i-plus');
        document.getElementById(btn.getAttribute('aria-controls')).hidden = !selected;
      });
      const image = $('#exp-photo');
      image.src = 'assets/images/' + button.dataset.photo + '.webp';
      image.alt = button.dataset.alt;
    };
  });

  let story = 0;
  const figures = all('.stories figure');
  all('[data-story]').forEach(button => {
    button.onclick = () => {
      story = (story + Number(button.dataset.story) + figures.length) % figures.length;
      figures.forEach((fig, i) => { fig.hidden = i !== story; });
      $('#story-page').textContent = padded(story + 1) + ' / ' + padded(figures.length);
    };
  });

  // A date input, both steppers and every cabin link feed the same calculation.
  const cabin = $('#cabin');
  const arrival = $('#arrival');
  const departure = $('#departure');
  const guestField = $('#guests');
  const nightField = $('#nights');
  function readCount(input) {
    if (!/^\d+$/.test(input.value)) return NaN;
    const n = Number(input.value);
    return Number.isSafeInteger(n) ? n : NaN;
  }
  const selected = () => cabins.find(c => c.id === cabin.value);
  cabin.innerHTML = cabins.map(c => `<option value="${c.id}">${c.name} · ${c.location}</option>`).join('');
  $('#extras').innerHTML = extras.map(extra => `
    <label class="extra">
      <input type="checkbox" value="${extra.id}">
      ${icon(extra.icon)}<span>${extra.name}</span><span>${money(extra.rate)} / guest</span>
    </label>`).join('');
  const stayInput = () => ({
    id: cabin.value, arrival: arrival.value, departure: departure.value, guests: readCount(guestField),
    addOns: all('#extras input:checked').map(input => input.value)
  });

  function selectCabin(id) {
    cabin.value = id;
    const { capacity, name } = selected();
    const reduced = readCount(guestField) > capacity;
    if (reduced) guestField.value = capacity;
    update({ notice: reduced ? `Guest count adjusted to ${capacity}, the limit at ${name}.` : '' });
  }

  function setDates(start, length) {
    arrival.value = start;
    departure.value = shift(start, length);
    update({ source: 'dates' });
  }

  function line(description, amount) {
    return `<p><span>${description}</span><span>${money(amount)}</span></p>`;
  }

  function update({ source, notice = '' } = {}) {
    const current = selected();
    const { first, lastArrival, lastDeparture } = bookingWindow();
    arrival.min = first;
    arrival.max = lastArrival;
    const startOK = validDate(arrival.value) && arrival.value >= first && arrival.value <= lastArrival;
    const start = startOK ? arrival.value : first;
    const remaining = Math.min(maxNights, distance(start, lastDeparture));
    departure.min = shift(start, 1);
    departure.max = shift(start, remaining);
    $('#capacity').textContent = 'Max ' + current.capacity;
    let nights = readCount(nightField);
    if (source === 'dates') {
      const ordered = startOK && validDate(departure.value) && departure.value >= departure.min && departure.value <= departure.max;
      if (ordered) nightField.value = distance(start, departure.value);
      nights = readCount(nightField);
    } else if (startOK && (source === 'arrival' || source === 'nights')) {
      // Moving check-in keeps the previous duration where the calendar allows it.
      if (source === 'arrival' && Number.isFinite(nights) && nights > remaining) {
        nights = remaining;
        nightField.value = nights;
      }
      departure.value = nights >= 1 && nights <= remaining ? shift(start, nights) : '';
    }
    const guests = readCount(guestField);
    const quote = estimate(stayInput(), first);
    const badDates = !startOK || !departure.validity.valid;
    const invalidNights = !Number.isInteger(nights) || nights < 1 || nights > remaining;
    const invalidGuests = !Number.isInteger(guests) || guests < 1 || guests > current.capacity;
    const countIssue = invalidNights
      ? (remaining === 1 ? 'Only one night fits before the last checkout.' : 'Choose 1–' + remaining + ' nights.')
      : invalidGuests ? 'Choose 1–' + current.capacity + ' guests for ' + current.name + '.' : '';
    $('#date-hint').textContent = badDates && !countIssue ? quote.error :
      'Stay dates from ' + prettyDate(first) + ' to ' + prettyDate(lastDeparture);
    $('#count-hint').hidden = !countIssue && !notice;
    $('#count-hint').textContent = countIssue || notice;
    nightField.setAttribute('aria-invalid', String(invalidNights));
    guestField.setAttribute('aria-invalid', String(invalidGuests));
    arrival.setAttribute('aria-invalid', String(!startOK));
    departure.setAttribute('aria-invalid', String(startOK && !departure.validity.valid));
    $('#closure').textContent = current.name + ' closes for maintenance on the first ' + TerraStay.days[current.closedDay] + ' night of each month.';
    all('[data-step]').forEach(btn => {
      const isNight = btn.dataset.step === 'nights';
      const value = (isNight ? nights : guests) || 0;
      const upper = isNight ? remaining : current.capacity;
      const increment = btn.dataset.amount === '1';
      btn.disabled = (isNight && !startOK) || (increment ? value >= upper : value <= 1);
    });

    $('#quote-image').src = photo(current, true);
    $('#quote-image').className = current.id;
    $('#quote-title').textContent = current.name;
    $('#quote-location').textContent = current.location + ', ' + current.state;
    $('#inquire').disabled = Boolean(quote.error || countIssue);
    $('#inquire span').textContent = quote.blocked ? 'Ask about alternatives' : 'Inquire about this stay';
    $('.status').classList.toggle('unavailable', Boolean(quote.error || quote.blocked || countIssue));
    $('#next-date').hidden = true;
    if (quote.error || countIssue) {
      $('#availability').textContent = countIssue || quote.error;
      $('#price-lines').replaceChildren();
      $('#total').textContent = '—';
      return;
    }
    if (quote.blocked) {
      $('#availability').textContent = 'Closed for maintenance on ' + prettyDate(quote.blocked) + '.';
      const next = nextOpening(current, arrival.value, nights, lastDeparture);
      $('#next-date').hidden = !next;
      if (next) {
        $('#next-date').textContent = 'Move check-in to ' + prettyDate(next);
        $('#next-date').onclick = () => setDates(next, nights);
      }
    } else {
      $('#availability').innerHTML = icon('check') + ' Available for these dates';
    }
    $('#price-lines').innerHTML =
      line(`${count(nights, 'night')} × ${money(current.rate)}`, quote.base) +
      (quote.items.length ? quote.items.map(item =>
        line(`${item.name} × ${guests}`, item.amount)).join('') : line('Add-ons', 0)) +
      line(`Estimated tax (${TerraStay.taxPercent}%)`, quote.tax);
    $('#total').textContent = money(quote.total);
  }

  cabin.onchange = () => selectCabin(cabin.value);
  $('#extras').onchange = update;
  arrival.oninput = () => update({ source: 'arrival' });
  departure.oninput = () => update({ source: 'dates' });
  nightField.oninput = () => update({ source: 'nights' });
  guestField.oninput = () => update({ source: 'guests' });
  // Refresh native date limits when returning to a tab after midnight in India.
  window.addEventListener('focus', () => {
    if (arrival.min !== today()) update();
  });
  all('[data-step]').forEach(button => {
    button.onclick = () => {
      const field = document.getElementById(button.dataset.step);
      const upper = field === nightField ? distance(arrival.value, departure.max) : selected().capacity;
      const next = (readCount(field) || 0) + Number(button.dataset.amount);
      field.value = Math.min(upper, Math.max(1, next));
      update({ source: button.dataset.step });
    };
  });
  $('#notice').textContent = 'Sample availability and prices in INR. Your host confirms the final rate and dates.';
  const initialNights = readCount(nightField);
  setDates(nextOpening(selected(), shift(today(), 1), initialNights), initialNights);

  // Only the bundled local server enables POST. The portable version produces a draft.
  const localMode = document.documentElement.dataset.inbox === 'local';
  const dialog = $('#dialog');
  const form = $('#contact-form');
  let trip = null;
  let sending = false;

  function showForm() {
    $('#dialog-title').textContent = 'Stay inquiry';
    $('#outcome').hidden = true;
    $('#form-error').textContent = '';
    form.hidden = false;
    $('#submit').textContent = localMode ? 'Save inquiry locally' : 'Prepare inquiry';
    $('#form-info').textContent = localMode
      ? 'This test saves an inquiry on this computer only. No email or reservation is made.'
      : 'Prepare a draft to copy or open in your email app. Nothing is sent automatically.';
  }

  function openInquiry(withDates) {
    if (sending) return;
    trip = withDates ? stayInput() : null;
    if (trip) {
      const q = estimate(trip);
      if (q.error) { update(); return; }
      trip.alternatives = Boolean(q.blocked);
      $('#summary').textContent = (q.blocked ? 'Requesting alternatives for ' : '') +
        `${q.cabin.name}, ${q.cabin.location} · ${prettyDate(q.arrival)} – ${prettyDate(q.departure)} · ${count(q.guests, 'guest')} · ${money(q.total)}`;
    } else {
      $('#summary').textContent = 'Ask about a cabin, dates or getting here.';
    }
    showForm();
    dialog.showModal();
    form.elements.name.focus({ preventScroll: true });
  }
  $('#inquire').onclick = () => openInquiry(true);
  $('#contact').onclick = () => openInquiry(false);
  $('.dismiss').onclick = () => dialog.close();
  dialog.addEventListener('cancel', event => { if (sending) event.preventDefault(); });
  dialog.onclick = e => {
    if (sending || e.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) dialog.close();
  };
  $('#edit').onclick = () => { showForm(); form.elements.name.focus(); };

  function draftText(contact, q) {
    const lines = ['Hello TerraStay,', ''];
    if (q) {
      const request = q.blocked ? 'Could you suggest alternatives to the following dates for' : 'Could you confirm availability for';
      lines.push(`${request} ${q.cabin.name} in ${q.cabin.location}?`,
        `${prettyDate(q.arrival)} to ${prettyDate(q.departure)} · ${count(q.nights, 'night')} · ${count(q.guests, 'guest')}`,
        `Cabin: ${money(q.base)}`,
        ...q.items.map(item => `${item.name} for ${count(q.guests, 'guest')}: ${money(item.amount)}`),
        `Estimated tax: ${money(q.tax)}`, `Estimated total: ${money(q.total)}`, '');
    } else {
      lines.push('I would like to know more about staying at TerraStay.', '');
    }
    if (contact.message) lines.push(contact.message, '');
    return [...lines, 'Thank you,', contact.name, contact.email].join('\n');
  }

  form.onsubmit = async event => {
    event.preventDefault();
    if (sending) return;
    const contact = Object.fromEntries(new FormData(form));
    Object.keys(contact).forEach(key => { contact[key] = contact[key].trim(); });
    const q = trip && estimate(trip);
    const error = TerraStay.contactError(contact);
    if (error || !form.checkValidity()) {
      $('#form-error').textContent = error || 'Please check your name and email.';
      (contact.name.length < 2 ? form.elements.name : form.elements.email).focus();
      return;
    }
    if (q && (q.error || (q.blocked && !trip.alternatives))) {
      $('#form-error').textContent = 'Close this form and check the dates again.';
      update();
      return;
    }

    if (localMode) {
      sending = true;
      $('#submit').disabled = true;
      $('.dismiss').disabled = true;
      try {
        const response = await fetch('./api/inquiries', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ contact, trip }), signal: AbortSignal.timeout(10000)
        });
        if (!response.ok || !(await response.json()).saved) throw new Error('Save failed.');
      } catch {
        $('#form-error').textContent = 'Could not verify a save. Check the local server and inbox before retrying.';
        return;
      } finally {
        sending = false;
        $('#submit').disabled = false;
        $('.dismiss').disabled = false;
      }
    }

    const draft = draftText(contact, q);
    form.hidden = true;
    $('#outcome').hidden = false;
    $('#dialog-title').textContent = localMode ? 'Inquiry saved' : 'Your draft is ready';
    $('#outcome-note').textContent = localMode
      ? 'Saved in the local inbox. No email was sent or dates reserved.'
      : 'Add your host’s address in your email app before sending. This demo has no connected inbox.';
    $('#edit').hidden = localMode;
    $('#copy').textContent = 'Copy inquiry';
    $('#draft').value = draft;
    $('#mail').href = 'mailto:?subject=' + encodeURIComponent('TerraStay inquiry' + (q ? ' · ' + q.cabin.name : '')) +
      '&body=' + encodeURIComponent(draft);
    $('#copy').focus();
    if (localMode) form.reset();
  };

  $('#copy').onclick = async () => {
    const draft = $('#draft');
    try {
      await navigator.clipboard.writeText(draft.value);
      $('#copy').textContent = 'Copied';
    } catch {
      draft.focus();
      draft.select();
      $('#copy').textContent = document.execCommand('copy') ? 'Copied' : 'Select & copy text';
    }
  };
})();
