import { describe, expect, it } from 'vitest';
import { criticalHotlines } from '../../data/cms';
import hotlines from '../../data/philippines_hotlines.json';
import { telHref } from '../phone';

describe('telHref', () => {
  it.each([
    ['911', 'tel:911'],
    ['(02) 8722-0650', 'tel:0287220650'],
    ['+63 917 847 5757', 'tel:+639178475757'],
    ['0917-847-5757 (Text Hotline)', 'tel:09178475757'],
    ['1342 (24/7 Hotline)', 'tel:1342'],
    ['(02) 8911-5061 to 65 local 100', 'tel:0289115061'],
    ['8236-5010 loc. 8002, 8021; (045) 935-4004', 'tel:82365010'],
  ])('turns "%s" into %s', (display, href) => {
    expect(telHref(display)).toBe(href);
  });

  it.each(['Text LTOHELP to 2600 (All networks)', '(Hotline)', ''])(
    'returns null for "%s"',
    display => {
      expect(telHref(display)).toBeNull();
    }
  );

  it('gives every listed hotline a dialable length', () => {
    const numbers = [...Object.values(hotlines).flat(), ...criticalHotlines]
      .flatMap(h => h.numbers)
      .filter(n => !n.startsWith('Text '));

    expect(numbers.length).toBeGreaterThan(0);
    // Short codes, 7-digit local numbers, landlines with area code, mobiles.
    const badLinks = numbers.filter(
      n => !/^tel:(\d{3,4}|\d{7}|\d{10,11})$/.test(telHref(n) ?? '')
    );
    expect(badLinks).toEqual([]);
  });
});
