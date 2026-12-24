'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { estimate, validDate, shift, nextOpening, cabins, contactError, bookingWindow } = require('../js/stay');
const input = { id: 'wayanad', arrival: '2027-01-10', departure: '2027-01-12', guests: 2, addOns: [] };
const calculate = changes => estimate({ ...input, ...changes }, '2026-12-24');

test('accommodation is charged per cabin, extras once per guest', () => {
  const q = calculate({ addOns: ['dinner', 'trek'] });
  assert.deepEqual([q.nights, q.base, q.items[0].amount, q.items[1].amount, q.tax, q.total],
    [2, 13000, 2400, 1600, 850, 17850]);
  assert.equal(calculate({ guests: 1 }).total, 13650);
  assert.equal(calculate({ guests: 1, addOns: ['trek'] }).total, 14490);
});

test('1 and 14 nights are inclusive limits', () => {
  assert.equal(calculate({ departure: '2027-01-11' }).nights, 1);
  assert.equal(calculate({ departure: '2027-01-24', id: 'coorg', guests: 4,
    addOns: ['trek', 'dinner'] }).total, 123060);
  for (const departure of ['2027-01-09', '2027-01-10', '2027-01-25', '']) {
    assert.ok(calculate({ departure }).error);
  }
});

test('past, malformed and impossible dates are rejected', () => {
  assert.ok(calculate({ arrival: '2026-12-23', departure: '2026-12-25' }).error);
  for (const d of ['2026-02-29', '2027-13-34', '1/1/2028', null, '']) assert.equal(validDate(d), false);
  assert.equal(shift('2028-02-28', 1), '2028-02-29');
  assert.equal(shift('2027-12-31', 1), '2028-01-01');
});

test('day and month must fit the calendar, including leap years', () => {
  for (const date of ['2027-00-01', '2027-13-01', '2027-01-00', '2027-01-32',
    '2027-04-31', '2027-02-29', '2028-02-30']) {
    assert.equal(validDate(date), false, date);
    assert.ok(calculate({ arrival: date }).error);
    assert.ok(calculate({ departure: date }).error);
  }
  assert.ok(validDate('2027-01-31'));
  assert.ok(validDate('2028-02-29'));
  const leapDay = { ...input, arrival: '2028-02-29', departure: '2028-03-01' };
  assert.equal(estimate(leapDay, '2027-01-01').nights, 1);
});

test('both endpoints are limited to today through the end of next year', () => {
  assert.deepEqual(bookingWindow('2026-12-24'), {
    first: '2026-12-24', lastArrival: '2027-12-30', lastDeparture: '2027-12-31'
  });
  assert.equal(calculate({ arrival: '2026-12-31', departure: '2027-01-01' }).nights, 1);
  assert.equal(calculate({ arrival: '2027-12-30', departure: '2027-12-31' }).nights, 1);
  assert.ok(calculate({ arrival: '2027-12-30', departure: '2028-01-01' }).error);
  assert.ok(calculate({ arrival: '2028-01-10', departure: '2028-01-11' }).error);
  assert.equal(nextOpening(cabins[0], '2027-12-30', 2, '2027-12-31'), null);
});

test('the booking window advances on 1 January', () => {
  const dates = { ...input, arrival: '2027-12-31', departure: '2028-01-01' };
  assert.ok(estimate(dates, '2026-12-31').error);
  assert.equal(estimate(dates, '2027-01-01').nights, 1);
  assert.equal(bookingWindow('2027-01-01').lastDeparture, '2028-12-31');
});

test('maintenance uses occupied nights, excluding checkout', () => {
  const arrival = '2027-01-02';
  assert.equal(calculate({ arrival, departure: '2027-01-04' }).blocked, null);
  assert.equal(calculate({ arrival, departure: '2027-01-05' }).blocked, '2027-01-04');
  assert.equal(nextOpening(cabins[0], arrival, 3), '2027-01-05');
  assert.equal(nextOpening(cabins[1], arrival, 3), arrival);
});

test('each cabin admits one guest through its displayed capacity', () => {
  for (const { id, capacity } of cabins) {
    for (let guests = 1; guests <= capacity; guests++) {
      assert.equal(calculate({ id, guests }).guests, guests);
    }
    for (const guests of [-1, 0, 1.5, '2', capacity + 1]) {
      assert.ok(calculate({ id, guests }).error);
    }
  }
  assert.ok(calculate({ id: 'missing' }).error);
  for (const addOns of [['bad'], ['trek', 'trek'], null, 'trek']) assert.ok(calculate({ addOns }).error);
});

test('accept Gmail including plus tags and reject other domains and malformed addresses', () => {
  const data = { name: 'Demo Guest', email: 'demo.guest+stay@GMAIL.COM', message: '' };
  assert.equal(contactError(data), '');
  for (const email of ['test@example.com', 'test@notgmail.com', 'test@gmail.com.example',
    'test@@gmail.com', '@gmail.com', 'test..user@gmail.com', 'user@gmailXcom', 'a b@gmail.com']) {
    assert.match(contactError({ ...data, email }), /@gmail\.com/);
  }
  for (const invalid of [{ name: '   ' }, { email: 'missing-domain' }, { message: 'a'.repeat(601) }]) {
    assert.ok(contactError({ ...data, ...invalid }));
  }
});
