import { useRegisterSW } from 'virtual:pwa-register/react';

/** Propose doucement d'installer une nouvelle version de l'app quand elle est disponible. */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      // Vérifie les mises à jour quand l'app revient au premier plan.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg?.update();
      });
    },
  });
  if (!needRefresh) return null;
  return (
    <div className="toast" role="status">
      <div className="grow">Une nouvelle version de My Place est prête ✨</div>
      <button onClick={() => setNeedRefresh(false)}>Plus tard</button>
      <button onClick={() => updateServiceWorker(true)}>Mettre à jour</button>
    </div>
  );
}
