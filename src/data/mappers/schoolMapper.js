/**
 * School DTO Mapper.
 * Converts between backend API shape (SchoolDto / createSchoolSchema)
 * and the Expo Admin UI model.
 */

import { codeToDisplayClass, displayToClassCode, formatClassRange } from '../../utils/classes';

const VALID_BOARDS = new Set(['CBSE', 'ICSE', 'STATE', 'CAMBRIDGE', 'IB']);

function normalizeBoard(value) {
  const upper = String(value || 'CBSE').trim().toUpperCase();
  return VALID_BOARDS.has(upper) ? upper : 'CBSE';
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

export function mapSchoolFromApi(dto) {
  if (!dto) return dto;

  const rawClasses = Array.isArray(dto.classLevels)
    ? dto.classLevels
    : Array.isArray(dto.classes)
      ? dto.classes
      : [];
  const classes = rawClasses.map(codeToDisplayClass).filter(Boolean);
  const board = normalizeBoard(dto.board ?? dto.affiliationBoard);
  const logoUrl = dto.logoUrl ?? dto.logoUri ?? null;

  return {
    id: dto.id ?? '',
    slug: dto.slug ?? '',
    name: dto.name ?? '',
    shortName: dto.shortName ?? '',
    board,
    boardLabel: dto.boardLabel ?? board,
    affiliationBoard: board,
    affiliationCode: dto.affiliationCode ?? '',
    type: dto.type ?? null,
    address: dto.address ?? '',
    location: dto.location ?? '',
    logoUrl,
    logoUri: logoUrl,
    uniformColors: Array.isArray(dto.uniformColors) ? dto.uniformColors : [],
    classLevels: Array.isArray(dto.classLevels) ? dto.classLevels : normalizeClassLevels(classes),
    classes,
    classRangeDisplay: formatClassRange(classes),
    showInCustomerApp:
      dto.showInCustomerApp !== undefined ? Boolean(dto.showInCustomerApp) : true,
    deliveryDays: dto.deliveryDays ?? null,
    productCount: Number(dto.productCount) || 0,
  };
}

export function mapSchoolToApi(form) {
  if (!form) return form;

  const classLevels = normalizeClassLevels(form.classLevels ?? form.classes);
  const payload = {
    name: String(form.name || '').trim(),
    board: normalizeBoard(form.board ?? form.affiliationBoard),
    classLevels,
    showInCustomerApp:
      form.showInCustomerApp !== undefined ? Boolean(form.showInCustomerApp) : true,
  };

  if (form.shortName && String(form.shortName).trim().length >= 2) {
    payload.shortName = String(form.shortName).trim();
  }
  if (form.affiliationCode !== undefined) {
    const code = String(form.affiliationCode || '').trim();
    payload.affiliationCode = code || null;
  }
  if (form.address !== undefined) {
    const addr = String(form.address || '').trim();
    payload.address = addr || null;
  }
  if (form.location !== undefined) {
    const loc = String(form.location || '').trim();
    payload.location = loc || null;
  }
  if (form.logoUrl !== undefined || form.logoUri !== undefined) {
    const rawLogo = form.logoUrl ?? form.logoUri;
    payload.logoUrl = rawLogo && /^https?:\/\//i.test(String(rawLogo).trim())
      ? String(rawLogo).trim()
      : null;
  }
  if (Array.isArray(form.uniformColors)) {
    payload.uniformColors = form.uniformColors;
  }
  if (form.deliveryDays !== undefined && form.deliveryDays !== null && form.deliveryDays !== '') {
    payload.deliveryDays = Number(form.deliveryDays);
  }

  return payload;
}
