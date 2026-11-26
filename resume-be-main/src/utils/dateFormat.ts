/** Display as "Mon YYYY" for resume lines; treats "Present" literally. */
export function formatMonthYear(dateValue?: string | Date) {
  if (!dateValue) return '';
  if (typeof dateValue === 'string' && dateValue.trim().toLowerCase() === 'present') return 'Present';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}
