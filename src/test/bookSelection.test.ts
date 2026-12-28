import { describe, it, expect } from 'vitest';
import { addShownRecipes, canEditBook } from '@/lib/bookSelection';
describe('book selection and access', () => {
  it('adds only shown recipes, preserving existing order without duplicates', () => {
    expect(addShownRecipes(['c', 'a'], ['a', 'b'])).toEqual(['c', 'a', 'b']);
  });
  it('Viewers cannot edit even their own book', () => {
    expect(canEditBook({ id: 'viewer', role: 'VIEWER', active: true }, 'viewer')).toBe(false);
  });
  it('owners edit only their books and admins edit any book', () => {
    expect(canEditBook({ id: 'owner', role: 'RECIPE_OWNER', active: true }, 'other')).toBe(false);
    expect(canEditBook({ id: 'owner', role: 'RECIPE_OWNER', active: true }, 'owner')).toBe(true);
    expect(canEditBook({ id: 'admin', role: 'ADMIN', active: true }, 'other')).toBe(true);
  });
  it('inactive members cannot edit', () => {
    expect(canEditBook({ id: 'admin', role: 'ADMIN', active: false }, 'other')).toBe(false);
  });
});
