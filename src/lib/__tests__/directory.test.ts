import { describe, it, expect } from 'vitest';
import { directoryHref, titleCase } from '../directory';

describe('titleCase', () => {
  it('lowercases back-to-back small words', () => {
    expect(titleCase('OFFICE OF THE PRESIDENT')).toBe(
      'Office of the President'
    );
    expect(titleCase('DEPARTMENT OF THE INTERIOR AND LOCAL GOVERNMENT')).toBe(
      'Department of the Interior and Local Government'
    );
  });

  it('keeps parenthetical acronyms and leaves mixed case alone', () => {
    expect(titleCase('CIVIL SERVICE COMMISSION (CSC)')).toBe(
      'Civil Service Commission (CSC)'
    );
    expect(titleCase('Department of Finance')).toBe('Department of Finance');
  });
});

describe('directoryHref', () => {
  it('finds the detail page for a slug from any directory file', () => {
    expect(directoryHref('department-of-trade-and-industry')).toBe(
      '/government/departments/department-of-trade-and-industry'
    );
  });

  it('returns undefined for a slug no entry has', () => {
    expect(directoryHref('no-such-office')).toBeUndefined();
  });
});
