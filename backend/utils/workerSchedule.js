const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const DEFAULT_WORKER_AVAILABILITY = WEEKDAYS.map((_, day) => ({
  day,
  enabled: day >= 1 && day <= 6,
  start: day === 6 ? '10:00' : '09:00',
  end: day === 6 ? '14:00' : '18:00',
}));

function localDateTimeToUtc(dateKey, time, timeZone) {
  const [year, month, day] = dateKey.split('-').map(Number);
  const [hour, minute] = time.split(':').map(Number);
  const target = Date.UTC(year, month - 1, day, hour, minute);
  let guess = target;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(guess));
    const fields = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    const represented = Date.UTC(
      Number(fields.year),
      Number(fields.month) - 1,
      Number(fields.day),
      Number(fields.hour),
      Number(fields.minute),
    );
    guess += target - represented;
  }

  return new Date(guess);
}

function shiftDateKey(dateKey, amount) {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + amount)).toISOString().slice(0, 10);
}

export function calculateFreeSlots(startKey, days, availability, appointments, timeZone) {
  const freeSlots = [];

  for (let offset = 0; offset < days; offset += 1) {
    const dateKey = shiftDateKey(startKey, offset);
    const day = new Date(`${dateKey}T12:00:00Z`).getUTCDay();
    const hours = availability.find((item) => item.day === day);
    if (!hours?.enabled) continue;

    const [startHour, startMinute] = hours.start.split(':').map(Number);
    const [endHour, endMinute] = hours.end.split(':').map(Number);
    const startsAtMinute = startHour * 60 + startMinute;
    const endsAtMinute = endHour * 60 + endMinute;
    let count = 0;

    for (
      let minute = startsAtMinute;
      minute + 60 <= endsAtMinute;
      minute += 60
    ) {
      const slotStart = localDateTimeToUtc(
        dateKey,
        `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`,
        timeZone,
      );
      if (slotStart <= new Date()) continue;
      const slotEnd = new Date(slotStart.getTime() + 60 * 60 * 1000);
      const isBooked = appointments.some(
        (appointment) =>
          new Date(appointment.scheduledStart) < slotEnd &&
          new Date(appointment.scheduledEnd) > slotStart,
      );
      if (!isBooked) count += 1;
    }

    freeSlots.push({ date: dateKey, count });
  }

  return freeSlots;
}
