import sizes from '@/data/sizes.json';

export const SIZE_PRODUCTS = [
  { id: 'pallet', label: 'พาเลทไม้', unit: 'ซม.' },
  { id: 'crate', label: 'ลังไม้', unit: 'ซม.' },
  { id: 'packing', label: 'แพ็คกิ้งไม้', unit: 'ซม.' },
  { id: 'parts', label: 'ขาไม้ / บล็อกไม้', unit: 'มม.' },
];

export const SIZE_FIELDS = ['name', 'w', 'l', 'h', 'unit', 'type', 'note'];

export function getSizes(product) {
  return Array.isArray(sizes[product]) ? sizes[product] : [];
}
