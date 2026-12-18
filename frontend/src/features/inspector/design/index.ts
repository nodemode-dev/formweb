import type { DesignContext, Part } from './context';
import { installLayout } from './layout';
import { installSpace } from './space';
import { installPosition, installSize } from './size';
import { installAppearance, installTypography } from './typography';
import '../../../styles/design-pane.css';

export type { DesignContext } from './context';
export type { FieldRead, FieldState, Styles } from './field';

export interface DesignKit {
  sync(): void;
  field(key: string): HTMLElement | undefined;
  position: HTMLElement;
}

// The Design pane's compact sections (issue #66): Layout, Space, Size, Position, Typography and Appearance. Each
// control patches its own nodes on sync; nothing here is rebuilt to show a new value.
export function installDesign(ctx: DesignContext): DesignKit {
  const parts: Part[] = [installLayout(ctx), installSpace(ctx), installSize(ctx)];
  const position = installPosition(ctx);
  parts.push(position, installTypography(ctx), installAppearance(ctx));
  return {
    sync() { for (const part of parts) for (const one of part.synced) one.sync(); },
    field(key) { for (const part of parts) { const found = part.fields.get(key); if (found) return found; } return undefined; },
    position: position.block!
  };
}
