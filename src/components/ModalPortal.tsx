import { createPortal } from 'react-dom';
import type { ReactNode } from 'react';

// Modals must escape ancestors that carry a CSS transform (e.g. the entrance
// animations on dashboard cards): a transformed ancestor becomes the containing
// block for position:fixed and starts its own stacking context, which clips the
// overlay and lets later cards paint above it. Rendering into document.body
// keeps modal backdrops viewport-fixed and above everything.
export function ModalPortal({ children }: { children: ReactNode }) {
  return createPortal(children, document.body);
}
