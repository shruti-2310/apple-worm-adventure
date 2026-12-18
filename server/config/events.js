// Seasonal events by month-day (UTC). The bonus size is set in the economy config.
const EVENTS = [
  { id: 'spring', name: 'Spring Blossom Week', from: '03-20', to: '03-27' },
  { id: 'harvest', name: 'Apple Harvest Festival', from: '09-15', to: '09-30' },
  { id: 'winter', name: 'Winter Apple Fest', from: '12-10', to: '01-05' },
];
function activeEvent(date = new Date()) {
  const day = date.toISOString().slice(5, 10);
  return EVENTS.find((e) => (e.from <= e.to ? day >= e.from && day <= e.to : day >= e.from || day <= e.to)) || null;
}
module.exports = { EVENTS, activeEvent };
