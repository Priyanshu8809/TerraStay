/* Shared by the page, the optional Node server and the unit tests.
   Dates are Indian calendar dates. All prices below are illustrative INR. */
const TerraStay = (() => {
  const cabins = [
    {
      id: 'wayanad', name: 'Mistwood', location: 'Wayanad', state: 'Kerala',
      rate: 6500, capacity: 2, elevation: '1,150', feature: 'Private deck', icon: 'chair',
      description: 'A glass-fronted hideaway with a teak deck above the morning mist.',
      alt: 'A timber cabin and sunlit deck above Wayanad’s misty hills',
      closedDay: 1
    },
    {
      id: 'coorg', name: 'Pepper Grove', location: 'Coorg', state: 'Karnataka',
      rate: 7800, capacity: 4, elevation: '1,020', feature: 'Coffee estate', icon: 'coffee',
      description: 'Two bedrooms under the silver oaks, with coffee growing up to the veranda.',
      alt: 'A low cedar cabin in the dappled light of a coffee plantation',
      closedDay: 2
    },
    {
      id: 'kodaikanal', name: 'Pinefold', location: 'Kodaikanal', state: 'Tamil Nadu',
      rate: 7200, capacity: 3, elevation: '2,100', feature: 'Loft bed', icon: 'bed',
      description: 'A pine A-frame with a sleeping loft and a stone path into the woods.',
      alt: 'A glowing A-frame nestled among tall pines in Kodaikanal',
      closedDay: 3
    }
  ];
  const extras = [
    { id: 'dinner', name: 'Bonfire Dinner', rate: 1200, icon: 'fire' },
    { id: 'trek', name: 'Guided Trek', rate: 800, icon: 'mountain' }
  ];
  const taxPercent = 5; // Demonstration rate only. Confirm the applicable tax before launch.
  const maxNights = 14;
  const dayMs = 86400000;
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const today = () => new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date());

  function validDate(date) {
    if (typeof date !== 'string' || !/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(date)) return false;
    // Reject dates JavaScript would roll into the following month, e.g. 31 April.
    const timestamp = Date.parse(date);
    return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === date;
  }

  function shift(date, count) {
    return new Date(Date.parse(date) + count * dayMs).toISOString().slice(0, 10);
  }

  function distance(from, to) {
    return (Date.parse(to) - Date.parse(from)) / dayMs;
  }

  // The checkout date must also be within the two calendar years.
  function bookingWindow(first = today()) {
    const lastDeparture = (Number(first.slice(0, 4)) + 1) + '-12-31';
    return { first, lastArrival: shift(lastDeparture, -1), lastDeparture };
  }

  // Each cabin closes for maintenance on one night a month. Checkout is exclusive.
  function closedNight(cabin, arrival, nights) {
    for (let i = 0; i < nights; i++) {
      const date = shift(arrival, i);
      const d = new Date(date);
      if (d.getUTCDate() <= 7 && d.getUTCDay() === cabin.closedDay) return date;
    }
    return null;
  }

  function nextOpening(cabin, date, nights, lastDeparture = bookingWindow().lastDeparture) {
    let result = date;
    while (distance(result, lastDeparture) >= nights) {
      const conflict = closedNight(cabin, result, nights);
      if (!conflict) return result;
      result = shift(conflict, 1);
    }
    return null;
  }

  function estimate({ id, arrival, departure, guests, addOns }, earliest = today()) {
    const cabin = cabins.find(c => c.id === id);
    if (!cabin) return { error: 'Choose a cabin.' };
    if (!validDate(arrival) || !validDate(departure)) return { error: 'Enter valid check-in and check-out dates.' };
    if (arrival < earliest) return { error: 'Choose today or a later check-in date.' };
    const { lastArrival, lastDeparture } = bookingWindow(earliest);
    if (arrival > lastArrival || departure > lastDeparture) {
      return { error: 'Check in by 30 Dec and check out by 31 Dec ' + lastDeparture.slice(0, 4) + '.' };
    }
    const nights = distance(arrival, departure);
    if (nights < 1 || nights > maxNights) return { error: 'Choose a stay of 1–14 nights.' };
    if (!Number.isInteger(guests) || guests < 1 || guests > cabin.capacity) {
      return { error: 'Choose between 1 and ' + cabin.capacity + ' guests.' };
    }
    if (!Array.isArray(addOns) || new Set(addOns).size !== addOns.length ||
        !addOns.every(id => extras.some(extra => id === extra.id))) {
      return { error: 'Check your add-on selection.' };
    }
    const base = cabin.rate * nights;
    const items = extras.filter(extra => addOns.includes(extra.id))
      .map(extra => ({ ...extra, amount: guests * extra.rate }));
    const subtotal = base + items.reduce((sum, item) => sum + item.amount, 0);
    const tax = Math.round(subtotal * taxPercent / 100);
    if (!Number.isSafeInteger(subtotal + tax)) return { error: 'This total is too large to price accurately.' };
    const blocked = closedNight(cabin, arrival, nights);
    return { cabin, nights, guests, arrival, departure, base, items, subtotal, tax,
      total: subtotal + tax, blocked };
  }

  function contactError({ name, email, message }) {
    if (typeof name !== 'string' || name.trim().length < 2 || name.length > 80 || /[\r\n]/.test(name)) {
      return 'Enter a name between 2 and 80 characters.';
    }
    if (typeof email !== 'string' || email.length > 150 ||
        !/^[a-z0-9_+-]+(?:\.[a-z0-9_+-]+)*@gmail\.com$/i.test(email)) {
      return 'Enter an email address ending in @gmail.com.';
    }
    if (typeof message !== 'string' || message.length > 600) return 'Keep your note under 601 characters.';
    return '';
  }

  return { cabins, extras, taxPercent, maxNights, days, today, validDate, shift, distance, bookingWindow,
    nextOpening, estimate, contactError };
})();
if (typeof module !== 'undefined') module.exports = TerraStay;
