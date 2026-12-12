import test from 'node:test';
import assert from 'node:assert/strict';

import {
  isValidEmail,
  isValidPhone,
  getInitials,
  formatCurrency,
  toMinutes,
  hasTimeOverlap,
  validateBookingRequest
} from '../src/utils/validators.js';

test('email and phone validation helpers work accurately', () => {
  assert.equal(isValidEmail('saksham@example.com'), true);
  assert.equal(isValidEmail('invalid-email'), false);
  assert.equal(isValidPhone('+91-9876543210'), true);
  assert.equal(isValidPhone('abc'), false);
});

test('getInitials and formatCurrency format values reliably', () => {
  assert.equal(getInitials('Saksham Verma'), 'SV');
  assert.equal(getInitials('Sankalp'), 'SA');
  assert.equal(formatCurrency(180), '$180.00');
});

test('toMinutes and hasTimeOverlap detect booking conflicts', () => {
  assert.equal(toMinutes('09:30'), 570);
  assert.ok(Number.isNaN(toMinutes('99:00')));
  assert.equal(hasTimeOverlap('18:00', '20:00', '19:00', '21:00'), true);
  assert.equal(hasTimeOverlap('18:00', '20:00', '20:00', '22:00'), false);
});

test('validateBookingRequest enforces date, operating hours, capacity, and overlap rules', () => {
  const facility = {
    name: 'Clubhouse Hall',
    status: 'available',
    open_time: '08:00',
    close_time: '22:00',
    capacity: 20
  };
  const futureDate = '2099-12-20';
  const existingSlots = [
    { start_time: '18:00', end_time: '20:00', status: 'approved' },
    { start_time: '12:00', end_time: '14:00', status: 'cancelled' }
  ];

  assert.equal(
    validateBookingRequest({
      booking_date: futureDate,
      start_time: '12:30',
      end_time: '13:30',
      guests_count: 10,
      purpose: 'Study meetup',
      facility,
      existingSlots
    }),
    null
  );

  assert.match(
    validateBookingRequest({
      booking_date: futureDate,
      start_time: '19:00',
      end_time: '21:00',
      guests_count: 5,
      purpose: 'Overlap test',
      facility,
      existingSlots
    }),
    /overlaps/i
  );

  assert.match(
    validateBookingRequest({
      booking_date: futureDate,
      start_time: '10:00',
      end_time: '11:00',
      guests_count: 25,
      purpose: 'Capacity test',
      facility,
      existingSlots
    }),
    /between 1 and 20/i
  );

  assert.match(
    validateBookingRequest({
      booking_date: futureDate,
      start_time: '21:00',
      end_time: '23:00',
      guests_count: 4,
      purpose: 'Hours test',
      facility,
      existingSlots
    }),
    /between/i
  );
});
