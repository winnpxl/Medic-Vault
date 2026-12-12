/* @vitest-environment jsdom */
import '@testing-library/jest-dom/vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { DropdownField } from './DropdownField';
describe('DropdownField', () => {
  it('shows a placeholder and lets users choose a filled value', () => {
    const change = vi.fn();
    render(<DropdownField label="Department" placeholder="Select department" onChange={change}><option value="cardiology">Cardiology</option></DropdownField>);
    const field = screen.getByRole('combobox', {name:'Department'});
    expect(field).toHaveValue('');
    fireEvent.change(field,{target:{value:'cardiology'}});
    expect(field).toHaveValue('cardiology');
    expect(change).toHaveBeenCalledOnce();
  });
  it('associates errors with the native field', () => {
    render(<DropdownField label="Status" error="Choose a status"><option>Active</option></DropdownField>);
    expect(screen.getByRole('combobox',{name:'Status'})).toHaveAttribute('aria-invalid','true');
    expect(screen.getByRole('combobox',{name:'Status'})).toHaveAccessibleDescription('Choose a status');
  });
  it('preserves disabled state and form submission', () => {
    render(<form aria-label="Record"><DropdownField label="Role" name="role" defaultValue="staff"><option value="staff">Staff</option></DropdownField><DropdownField label="Access" disabled><option>View only</option></DropdownField></form>);
    expect(screen.getByRole('combobox',{name:'Access'})).toBeDisabled();
    expect(new FormData(screen.getByRole('form',{name:'Record'}) as HTMLFormElement).get('role')).toBe('staff');
  });
});
