const whole = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });
const tenths = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1, minimumFractionDigits: 1 });

export const number = (value: number) => whole.format(value);
export const oneDecimal = (value: number) => tenths.format(value);
