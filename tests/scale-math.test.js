const assert = require('assert');
const { distance, computeScale, measureLength, measureWithTwoAxis, measurementsToCsv } = require('../src/scale-math');

assert.strictEqual(distance({ x: 0, y: 0 }, { x: 3, y: 4 }), 5);
assert.strictEqual(distance({ x: 0, y: 0 }, { x: 3, y: 4 }, 'horizontal'), 3);
assert.strictEqual(distance({ x: 0, y: 0 }, { x: 3, y: 4 }, 'vertical'), 4);
assert.strictEqual(computeScale(10, 200), 0.05);

const measured = measureLength({ x: 10, y: 10 }, { x: 110, y: 10 }, 0.05, 'direct');
assert.strictEqual(measured.pixelLength, 100);
assert.strictEqual(measured.realLength, 5);

const skewMeasured = measureWithTwoAxis(
  { x: 0, y: 0 },
  { x: 60, y: 30 },
  { a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, realLength: 50 },
  { a: { x: 0, y: 0 }, b: { x: 20, y: 100 }, realLength: 80 },
);
assert.ok(Math.abs(skewMeasured.components.axisA - 27) < 1e-9);
assert.ok(Math.abs(skewMeasured.components.axisB - 24) < 1e-9);
assert.ok(Math.abs(skewMeasured.realLength - Math.hypot(27, 24)) < 1e-9);
assert.throws(() => measureWithTwoAxis(
  { x: 0, y: 0 },
  { x: 10, y: 0 },
  { a: { x: 0, y: 0 }, b: { x: 100, y: 0 }, realLength: 50 },
  { a: { x: 0, y: 0 }, b: { x: 200, y: 0 }, realLength: 80 },
), /parallel/);

const csv = measurementsToCsv([
  { name: 'A, quoted', pixelLength: 100, realLength: 5, mode: 'direct', a: { x: 0, y: 0 }, b: { x: 100, y: 0 } },
], 'mm');
assert.ok(csv.includes('"A, quoted"'));
assert.ok(csv.startsWith('name,pixel_length,real_length'));

assert.throws(() => computeScale(0, 100), /positive/);
assert.throws(() => computeScale(10, 0), /positive/);

console.log('scale-math tests passed');
