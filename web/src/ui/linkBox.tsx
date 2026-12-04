// Mostra um link pronto (de pacote) com os botões de copiar e compartilhar, o QR code e o aviso de tamanho. O link nunca
// passa por servidor; a pessoa escolhe para quem enviar.

import { useEffect, useState } from 'react';
import { LONG_LINK_CHARS, QR_MAX_CHARS } from '../domain/pack';
import { qrMatrix, qrPath } from '../domain/qr';
import { Collapse, showToast } from './components';

function QrCode({ url }: { url: string }) {
  const [state, setState] = useState<{ status: 'loading' } | { status: 'none' } | { status: 'ok'; path: string; size: number }>({ status: 'loading' });
  useEffect(() => {
    let alive = true;
    setState({ status: 'loading' });
    void qrMatrix(url).then((matrix) => alive && setState(matrix ? { status: 'ok', ...qrPath(matrix) } : { status: 'none' }));
    return () => {
      alive = false;
    };
  }, [url]);
  if (state.status === 'loading') return <p className="small-text muted">Gerando o QR code…</p>;
  if (state.status === 'none') return <p className="small-text muted">Este link é grande demais para um QR code. Envie o link por mensagem.</p>;
  return (
    <div style={{ display: 'grid', gap: 6, justifyItems: 'center' }}>
      {/* Fundo branco fixo: o leitor de QR precisa de contraste, mesmo nos temas escuro e madrugada. */}
      <svg role="img" aria-label="QR code do link. A pessoa pode apontar a câmera do celular para ele." viewBox={`0 0 ${state.size} ${state.size}`} shapeRendering="crispEdges" style={{ width: '100%', maxWidth: 280, height: 'auto', background: '#fff' }}>
        <rect width={state.size} height={state.size} fill="#fff" />
        <path d={state.path} fill="#000" />
      </svg>
      <p className="small-text muted" style={{ textAlign: 'center' }}>
        Aponte a câmera do celular para o QR code. Ele leva o mesmo link, com os mesmos dados.
      </p>
    </div>
  );
}

export function LinkBox({ url, label, shareTitle }: { url: string; label: string; shareTitle: string }) {
  const [showQr, setShowQr] = useState(false);
  // O QR code só é gerado na primeira vez que a pessoa pede; depois fica montado (escondido) para o recolher poder animar.
  const [qrAsked, setQrAsked] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      showToast('Link copiado.');
    } catch {
      showToast('Não foi possível copiar. Selecione o link e copie.');
    }
  };
  const share = async () => {
    try {
      await navigator.share({ title: shareTitle, url });
    } catch {
      /* a pessoa fechou a janela de compartilhar */
    }
  };
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <label className="label-text" htmlFor="pack-link">
        {label}
      </label>
      <textarea id="pack-link" className="input" readOnly rows={4} value={url} onFocus={(e) => e.currentTarget.select()} style={{ width: '100%', overflowWrap: 'anywhere' }} />
      <div className="btn-row">
        <button type="button" className="btn outline" onClick={() => void copy()}>
          Copiar link
        </button>
        {typeof navigator.share === 'function' && (
          <button type="button" className="btn" onClick={() => void share()}>
            Compartilhar
          </button>
        )}
        {url.length <= QR_MAX_CHARS && (
          <button
            type="button"
            className="btn tonal"
            aria-expanded={showQr}
            onClick={() => {
              setQrAsked(true);
              setShowQr((v) => !v);
            }}
          >
            {showQr ? 'Esconder o QR code' : 'Mostrar o QR code'}
          </button>
        )}
      </div>
      {qrAsked && url.length <= QR_MAX_CHARS && (
        <Collapse open={showQr}>
          <QrCode url={url} />
        </Collapse>
      )}
      {url.length > QR_MAX_CHARS && <p className="small-text muted">Este link é grande demais para um QR code legível: envie por mensagem.</p>}
      {url.length > LONG_LINK_CHARS && <p className="small-text muted">Este link é longo e alguns aplicativos de mensagem podem cortá-lo. Se não abrir para a pessoa, tire algumas informações e gere de novo.</p>}
    </div>
  );
}
