// Compartilhar a jornada por um link só de leitura. Os dados vão dentro do próprio link (veja domain/share.ts):
// nada passa por servidor. A mãe lê o aviso e escolhe antes de gerar.

import { useState } from 'react';
import { today } from '../../domain/dates';
import type { JourneyPhase } from '../../domain/journey';
import { LONG_LINK_CHARS, SNAPSHOT_LIMITS, buildSnapshot, encodeSnapshot, shareUrl } from '../../domain/share';
import type { Baby } from '../../domain/types';
import { Card, Dialog, showToast } from '../components';
import { CheckField } from '../fields';
import { Icon } from '../icons';

type Result = { url: string; long: boolean } | { error: string };

export function ShareJourney({ owner, phases }: { owner: Baby; phases: JourneyPhase[] }) {
  const [open, setOpen] = useState(false);
  const [measures, setMeasures] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const close = () => {
    setOpen(false);
    setResult(null);
    setMeasures(false);
  };

  const generate = async () => {
    setBusy(true);
    try {
      const snapshot = buildSnapshot({ owner, generatedOn: today(), phases, includeMeasures: measures });
      const payload = await encodeSnapshot(snapshot);
      const url = shareUrl(window.location.href, payload);
      setResult(url.length > SNAPSHOT_LIMITS.shareUrl ? { error: 'A jornada ficou grande demais para caber num link. Compartilhe o PDF.' } : { url, long: payload.length > LONG_LINK_CHARS });
    } catch {
      setResult({ error: 'Não foi possível gerar o link neste aparelho.' });
    } finally {
      setBusy(false);
    }
  };

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      showToast('Link copiado.');
    } catch {
      showToast('Não foi possível copiar. Selecione o link e copie.');
    }
  };
  const share = async (url: string) => {
    try {
      await navigator.share({ title: `Jornada de ${owner.isMother ? 'gestação' : owner.name}`, url });
    } catch {
      /* a pessoa fechou a janela de compartilhar */
    }
  };

  const ready = result && 'url' in result ? result : null;
  return (
    <>
      <div>
        <button type="button" className="btn tonal" onClick={() => setOpen(true)}>
          <Icon name="open" size={20} />
          Compartilhar a jornada
        </button>
      </div>
      <Dialog
        open={open}
        onClose={close}
        title="Compartilhar a jornada"
        actions={
          ready ? (
            <>
              <button type="button" className="btn text" onClick={close}>
                Fechar
              </button>
              <button type="button" className="btn outline" onClick={() => void copy(ready.url)}>
                Copiar link
              </button>
              {typeof navigator.share === 'function' && (
                <button type="button" className="btn" onClick={() => void share(ready.url)}>
                  Compartilhar
                </button>
              )}
            </>
          ) : (
            <>
              <button type="button" className="btn text" onClick={close}>
                {result ? 'Fechar' : 'Cancelar'}
              </button>
              {!result && (
                <button type="button" className="btn" disabled={busy} onClick={() => void generate()}>
                  {busy ? 'Gerando…' : 'Gerar link'}
                </button>
              )}
            </>
          )
        }
      >
        {result === null && (
          <>
            <p>Cria um link só de leitura com a jornada {owner.isMother ? 'da gestação' : `de ${owner.name}`}. Quem abrir o link vê a jornada, sem precisar de cadastro nem instalar nada.</p>
            <p>
              <strong>Vai no link:</strong> os títulos e as datas da jornada (marcos, consultas, vacinas, alimentos novos, momentos e marcos do desenvolvimento).
            </p>
            <p>
              <strong>Não vai:</strong> fotos, descrições, locais, nomes de profissionais, remédios, sintomas e exames.
            </p>
            <CheckField label="Incluir também as medidas (peso, altura, pressão...)" hint="Desligado por padrão." checked={measures} onChange={setMeasures} />
            <Card tone="warn">
              <p className="small-text">
                <strong>Cuidado:</strong> os dados vão dentro do próprio link e não passam por nenhum servidor do Crescer Bem. Mesmo assim, qualquer pessoa com o link vê o conteúdo, e os aplicativos de mensagem guardam o que é enviado. Envie só para quem você quer que veja. O link mostra a jornada de hoje e não atualiza sozinho.
              </p>
            </Card>
          </>
        )}
        {result && 'error' in result && (
          <p role="alert" style={{ fontWeight: 600 }}>
            {result.error}
          </p>
        )}
        {ready && (
          <>
            <p style={{ fontWeight: 600 }}>Link pronto.</p>
            <label className="label-text" htmlFor="share-link">
              Link da jornada
            </label>
            <textarea id="share-link" className="input" readOnly rows={4} value={ready.url} onFocus={(e) => e.currentTarget.select()} style={{ width: '100%', overflowWrap: 'anywhere' }} />
            <p className="small-text muted">É uma foto de hoje: para atualizar, gere um link novo. {ready.long && 'Este link é longo e alguns aplicativos podem cortá-lo; se não abrir para a pessoa, envie o PDF.'}</p>
          </>
        )}
      </Dialog>
    </>
  );
}
