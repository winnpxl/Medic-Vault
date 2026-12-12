import { forwardRef, useId, type SelectHTMLAttributes, type ReactNode } from 'react';
import { CaretDown, WarningCircle } from '@phosphor-icons/react';

export interface DropdownFieldProps extends SelectHTMLAttributes<HTMLSelectElement> {
  placeholder?: string;
  label?: string;
  error?: string;
  hint?: string;
  children?: ReactNode;
}

/** Native selection and keyboard behavior, with a separately laid-out Phosphor caret. */
export const DropdownField = forwardRef<HTMLSelectElement, DropdownFieldProps>(function DropdownField(
  { label, error, hint, placeholder, children, className = '', id, disabled, value, defaultValue, required, style, ...props }, ref,
) {
  const generatedId = useId();
  const fieldId = id || generatedId;
  const description = error || hint;
  const descriptionId = `${fieldId}-description`;
  return <span className={`dropdown-field ${className.replace(/\binput-field\b/g, '')}`} style={style} data-disabled={disabled || undefined} data-error={!!error || props['aria-invalid'] === true || props['aria-invalid'] === 'true' || undefined}>
    {label && <label htmlFor={fieldId} className="dropdown-label">{label}{required && <span aria-hidden="true"> *</span>}</label>}
    <span className="dropdown-control">
      <select {...props} ref={ref} id={fieldId} disabled={disabled} required={required} value={value} defaultValue={defaultValue ?? (value === undefined && placeholder ? '' : undefined)} aria-invalid={error ? true : props['aria-invalid']} aria-describedby={[props['aria-describedby'], description ? descriptionId : ''].filter(Boolean).join(' ') || undefined}>
        {placeholder && <option value="" disabled>{placeholder}</option>}
        {children}
      </select>
      <CaretDown className="dropdown-caret" size={16} weight="regular" aria-hidden="true" />
    </span>
    {description && <span id={descriptionId} className="dropdown-description">{error && <WarningCircle size={16} aria-hidden="true" />}{description}</span>}
  </span>;
});
