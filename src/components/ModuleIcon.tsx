import type { ModuleDef } from '../core/modules';
import { useSettings } from '../core/settings';

/** L'icône d'un module : l'emoji choisi, sinon l'icône d'origine. */
export function ModuleIcon({ module, size = 20 }: { module: ModuleDef; size?: number }) {
  const { icons } = useSettings();
  const emoji = icons[module.id];
  if (emoji) return <span className="emoji-icon" style={{ fontSize: size * 0.95, width: size, height: size }}>{emoji}</span>;
  return <module.icon size={size} strokeWidth={1.8} />;
}
