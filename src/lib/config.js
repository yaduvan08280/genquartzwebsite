// Business details in one place. Change these and every page updates.
export const CONFIG = {
  // TODO: replace with the real WhatsApp number (10 digits). 000000000 is a placeholder.
  whatsapp: '000000000',
  phone: '8569966304',
  email: 'support@genquartz.com',
  address: 'Shankar Nagar, Murlipura, Jaipur',
  website: 'www.genquartz.com',
  instagram: 'https://www.instagram.com/genquartz',
  facebook: 'https://www.facebook.com/genquartz',
  linkedin: 'https://www.linkedin.com/company/genquartz',
};

export const SIZES = ['3225 × 1625 mm', '3325 × 2030 mm', '3550 × 2050 mm'];
export const THICKNESS = '20 mm · 30 mm';

export const waLink = (text) =>
  `https://wa.me/91${CONFIG.whatsapp}?text=${encodeURIComponent(text)}`;
