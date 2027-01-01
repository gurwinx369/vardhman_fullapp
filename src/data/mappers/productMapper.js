/**
 * Product DTO Mapper.
 * Converts between backend API shape (AdminProductDto / createProductSchema)
 * and the Expo Admin UI model.
 */

import { LOW_STOCK_THRESHOLD } from '../../constants';
import { codeToDisplayClass, displayToClassCode, formatClassRange } from '../../utils/classes';

const CATEGORY_SLUG_MAP = Object.freeze({
  shirts: 'shirts',
  'shirts and tops': 'shirts',
  tops: 'shirts',
  trousers: 'trousers',
  bottoms: 'trousers',
  pants: 'trousers',
  skirts: 'skirts',
  pinafores: 'skirts',
  blazers: 'blazers',
  sweaters: 'sweaters',
  winter: 'sweaters',
  accessories: 'accessories',
  footwear: 'footwear',
  shoes: 'footwear',
});

export function normalizeCategorySlug(value) {
  const raw = String(value || '').trim().toLowerCase();
  if (!raw) return 'shirts';
  return CATEGORY_SLUG_MAP[raw] || raw.replace(/\s+/g, '-');
}

function normalizeClassLevels(values) {
  if (!Array.isArray(values)) return [];
  const out = [];
  const seen = new Set();
  for (const val of values) {
    const code = displayToClassCode(val);
    if (code && !seen.has(code)) {
      seen.add(code);
      out.push(code);
    }
  }
  return out;
}

/**
 * Map a backend AdminProductDto response to the UI model.
 * Preserves string `size` and `variantId` so UUID edits & stock adjustments work.
 */
export function mapProductFromApi(dto) {
  if (!dto) return dto;

  const classes = Array.isArray(dto.classes)
    ? dto.classes.map(codeToDisplayClass).filter(Boolean)
    : Array.isArray(dto.classLevels)
      ? dto.classLevels.map(codeToDisplayClass).filter(Boolean)
      : [];

  const defaultPrice = Number(dto.price ?? dto.sellingPrice) || 0;
  const defaultMrp = Number(dto.mrp) || defaultPrice;

  const sizes = Array.isArray(dto.sizes)
    ? dto.sizes.map((s) => {
        const variantPrice =
          s.price !== undefined && s.price !== null && s.price !== ''
            ? Number(s.price)
            : defaultPrice;
        const variantMrp =
          s.mrp !== undefined && s.mrp !== null && s.mrp !== ''
            ? Number(s.mrp)
            : defaultMrp >= variantPrice
              ? defaultMrp
              : variantPrice;
        return {
          variantId: s.variantId ?? s.id ?? null,
          size: String(s.size ?? ''),
          color: s.color || 'Default',
          stock: Math.max(0, Number.parseInt(s.stock, 10) || 0),
          price: Number.isFinite(variantPrice) ? variantPrice : defaultPrice,
          mrp: Number.isFinite(variantMrp) ? variantMrp : variantPrice,
        };
      })
    : [];

  const totalStock = Number.isFinite(Number(dto.stock))
    ? Number(dto.stock)
    : sizes.reduce((sum, s) => sum + s.stock, 0);

  const hasLowVariant = sizes.some((s) => s.stock > 0 && s.stock <= LOW_STOCK_THRESHOLD);
  let status = 'PUBLISHED';
  if (dto.draft) status = 'DRAFT';
  else if (totalStock === 0) status = 'OUT_OF_STOCK';
  else if (hasLowVariant || totalStock <= LOW_STOCK_THRESHOLD) status = 'LOW_STOCK';

  const price = sizes.length > 0 ? Math.min(...sizes.map((s) => s.price)) : defaultPrice;
  const mrp = sizes.length > 0 ? Math.min(...sizes.map((s) => s.mrp)) : defaultMrp;
  const schoolName = dto.school ?? dto.schoolName ?? 'Universal';

  return {
    id: dto.id ?? '',
    name: dto.name ?? '',
    schoolId: dto.schoolId ?? null,
    school: schoolName,
    schoolName,
    classes,
    classesSummary: formatClassRange(classes),
    price,
    sellingPrice: price,
    mrp,
    stock: totalStock,
    totalStock,
    status,
    draft: Boolean(dto.draft),
    isSetItem: Boolean(dto.isSetItem ?? dto.inSet),
    category: normalizeCategorySlug(dto.category),
    gender: dto.gender ?? 'Unisex',
    sku: dto.sku ?? '',
    image: dto.image ?? (Array.isArray(dto.photos) ? dto.photos[0] : null) ?? null,
    photos: Array.isArray(dto.photos) ? dto.photos : dto.image ? [dto.image] : [],
    description: dto.description ?? '',
    sizes,
  };
}

/**
 * Map a UI product form payload to the exact backend Zod request body
 * (`createProductSchema` / `updateProductSchema`).
 */
export function mapProductToApi(form) {
  if (!form) return form;

  const price = Number(form.sellingPrice ?? form.price) || 0;
  const mrp = form.mrp !== undefined && form.mrp !== '' ? Number(form.mrp) : price;
  const classLevels = normalizeClassLevels(form.classLevels ?? form.classes);
  const rawSizes = Array.isArray(form.variants)
    ? form.variants
    : Array.isArray(form.sizes)
      ? form.sizes
      : [];

  const variants = rawSizes.map((s, idx) => {
    const rawPrice = s.price !== undefined && s.price !== null && String(s.price).trim() !== ''
      ? Number(s.price)
      : price;
    const rawMrp = s.mrp !== undefined && s.mrp !== null && String(s.mrp).trim() !== ''
      ? Number(s.mrp)
      : mrp || rawPrice;
    const entry = {
      size: String(s.size ?? '').trim(),
      sizeSortOrder: Number.isInteger(s.sizeSortOrder) ? s.sizeSortOrder : idx,
      color: String(s.color || 'Default').trim() || 'Default',
      price: Number.isFinite(rawPrice) ? rawPrice : price,
      mrp: Number.isFinite(rawMrp) ? rawMrp : rawPrice,
      stock: Math.max(0, Number.parseInt(s.stock, 10) || 0),
    };
    const existingId = s.variantId || s.id;
    if (existingId && /^[0-9a-f-]{36}$/i.test(String(existingId))) {
      entry.id = String(existingId);
    }
    if (s.lowStockThreshold !== undefined) {
      entry.lowStockThreshold = Math.max(0, Number.parseInt(s.lowStockThreshold, 10) || 0);
    }
    return entry;
  });

  const payload = {
    name: String(form.name || '').trim(),
    schoolId: form.schoolId ? String(form.schoolId).trim() : null,
    category: normalizeCategorySlug(form.category),
    gender: form.gender || 'Unisex',
    description: form.description ? String(form.description).trim() : null,
    classLevels,
    draft: Boolean(form.draft),
    inSet: Boolean(form.inSet ?? form.isSetItem),
    variants,
  };

  if (Array.isArray(form.photos)) {
    payload.photos = form.photos.filter(
      (url) => typeof url === 'string' && /^https?:\/\//i.test(url.trim())
    );
  }

  return payload;
}
