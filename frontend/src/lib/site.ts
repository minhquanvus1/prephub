/** Operator details shown in the legal pages and footer. Set them at build time (see .env.example). */
export const SITE = {
  name: import.meta.env.VITE_SITE_NAME || 'GoIELTS',
  operator: import.meta.env.VITE_OPERATOR_NAME || 'the GoIELTS team',
  email: import.meta.env.VITE_CONTACT_EMAIL || 'support@goielts.com',
};
