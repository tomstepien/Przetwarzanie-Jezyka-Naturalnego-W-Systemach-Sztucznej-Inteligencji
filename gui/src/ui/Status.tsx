export function BackendError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="status" role="alert">
      <p className="status-title">Nie udało się pobrać danych z backendu</p>
      <p>{message}. Uruchom serwer w folderze projektu i spróbuj ponownie:</p>
      <pre><code>uvicorn api:app --reload --port 8000</code></pre>
      <button type="button" className="button" onClick={onRetry}>Spróbuj ponownie</button>
    </div>
  );
}

export function Placeholder({ lines = 3, label }: { lines?: number; label: string }) {
  return (
    <div className="placeholder" role="status" aria-label={label}>
      {Array.from({ length: lines }, (_, i) => <span key={i} style={{ width: `${90 - i * 18}%` }} />)}
    </div>
  );
}

