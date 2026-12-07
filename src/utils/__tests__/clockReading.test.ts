import { formatClockReading } from '../clockReading';

describe('formatClockReading', () => {
  it('reads hours from an hour up, minutes and seconds under', () => {
    expect(formatClockReading(7_196_000)).toBe('1:59:56');
    expect(formatClockReading(3_600_000)).toBe('1:00:00');
    expect(formatClockReading(1_287_900)).toBe('21:27');
    expect(formatClockReading(9_500)).toBe('0:09');
    expect(formatClockReading(-5)).toBe('0:00');
  });
});
