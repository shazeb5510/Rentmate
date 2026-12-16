import React from 'react';
import heroGearImg from '../assets/images/rentmate_hero_gear_1791991916098.jpg';
import userLogoImg from '../assets/images/rentmate_user_logo_1792414969358.jpg';
import officialLogoImg from '../assets/images/rentmate_official_logo_1792413381011.jpg';
import sonyCameraImg from '../assets/images/item_sony_camera_1791991921683.jpg';
import laserProjectorImg from '../assets/images/item_laser_projector_1791991916729.jpg';
import campingGearImg from '../assets/images/item_camping_gear_1791991916634.jpg';

export const LOCAL_IMAGES = {
  heroGear: heroGearImg,
  userLogo: userLogoImg,
  officialLogo: officialLogoImg,
  sonyCamera: sonyCameraImg,
  laserProjector: laserProjectorImg,
  campingGear: campingGearImg,
} as const;

const LEGACY_PATH_MAP: Record<string, string> = {
  'rentmate_hero_gear_1791991916098.jpg': heroGearImg,
  'rentmate_user_logo_1792414969358.jpg': userLogoImg,
  'rentmate_official_logo_1792413381011.jpg': officialLogoImg,
  'item_sony_camera_1791991921683.jpg': sonyCameraImg,
  'item_laser_projector_1791991916729.jpg': laserProjectorImg,
  'item_camping_gear_1791991916634.jpg': campingGearImg,
};

export function getFallbackItemImage(category?: string): string {
  switch (category) {
    case 'Projectors & AV':
      return laserProjectorImg;
    case 'Camping & Outdoor':
      return campingGearImg;
    case 'Cameras & Optics':
      return sonyCameraImg;
    default:
      return heroGearImg;
  }
}

export function resolveImageUrl(url?: string | null, category?: string): string {
  const trimmed = typeof url === 'string' ? url.trim() : '';
  if (!trimmed) {
    return getFallbackItemImage(category);
  }

  // Remap hardcoded /assets/images/... or /src/assets/images/... paths (including old Firestore records)
  // to Vite-bundled static ES asset URLs so production/Vercel builds resolve reliably.
  if (
    trimmed.startsWith('/assets/images/') ||
    trimmed.startsWith('assets/images/') ||
    trimmed.startsWith('/src/assets/images/') ||
    trimmed.startsWith('src/assets/images/')
  ) {
    const filename = trimmed.split('/').pop() || '';
    if (LEGACY_PATH_MAP[filename]) {
      return LEGACY_PATH_MAP[filename];
    }
    return getFallbackItemImage(category);
  }

  return trimmed;
}

export function handleItemImageError(
  e: React.SyntheticEvent<HTMLImageElement>,
  category?: string
): void {
  const img = e.currentTarget;
  if (img.dataset.fallbackApplied === 'true') {
    return;
  }
  img.dataset.fallbackApplied = 'true';
  img.src = getFallbackItemImage(category);
}
