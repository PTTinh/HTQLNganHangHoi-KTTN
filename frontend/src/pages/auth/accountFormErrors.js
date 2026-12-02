export function showAccountFormError(form, error, fallback = 'Không thể hoàn tất yêu cầu. Vui lòng thử lại.') {
  const response = error.response;
  const data = response?.status < 500 ? response.data : undefined;
  const errors = Object.entries(data?.errors || {});
  const fields = errors
    .filter(([name]) => form?.getFieldInstance(name))
    .map(([name, messages]) => ({ name, errors: messages }));

  if (fields.length) {
    form.setFields(fields);
    requestAnimationFrame(() => form.scrollToField(fields[0].name, { focus: true }));
    return null;
  }

  return errors[0]?.[1]?.[0] || data?.message || fallback;
}
