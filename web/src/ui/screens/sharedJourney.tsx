// Tela de quem recebeu o link da jornada: só leitura, sem cadastro. O conteúdo vem do próprio link e é
// conferido antes de aparecer (veja domain/share.ts); mesmo assim não é verificado pelo Crescer Bem.

import { useEffect, useState } from 'react';
import { Formats } from '../../domain/formats';
import { decodeSnapshot, snapshotTitle, snapshotToPhases, type Snapshot } from '../../domain/share';
import { Card, Loading } from '../components';
import { Link } from '../link';
import { useRoute } from '../router';
import { Phase } from './journey';

export function SharedJourneyScreen() {
  const route = useRoute();
  const payload = route.params.get('d') ?? '';
  const [state, setState] = useState<{ status: 'loading' } | { status: 'error' } | { status: 'ok'; snapshot: Snapshot }>({ status: 'loading' });

  useEffect(() => {
    let alive = true;
    setState({ status: 'loading' });
    void decodeSnapshot(payload).then((snapshot) => alive && setState(snapshot ? { status: 'ok', snapshot } : { status: 'error' }));
    return () => {
      alive = false;
    };
  }, [payload]);

  if (state.status === 'loading') return <Loading />;
  if (state.status === 'error') {
    return (
      <Card tone="warn">
        <h1>Este link não abre</h1>
        <p>O link pode ter sido cortado ao ser enviado ou não ser de uma jornada do Crescer Bem. Peça para a pessoa gerar e enviar o link de novo, ou combine de receber o PDF.</p>
        <div>
          <Link className="btn tonal" to="hoje">
            Abrir o Crescer Bem
          </Link>
        </div>
      </Card>
    );
  }

  const { snapshot } = state;
  const phases = snapshotToPhases(snapshot);
  return (
    <>
      <h1>{snapshotTitle(snapshot)}</h1>
      <Card tone="primary">
        <p>
          <strong>Jornada compartilhada, só para ver.</strong> Foi gerada em {Formats.date(snapshot.at)} e não atualiza sozinha. O conteúdo vem do link e não foi verificado pelo Crescer Bem: não é um documento médico.
        </p>
      </Card>
      {phases.map((phase) => (
        <Phase key={phase.id} phase={phase} currentLabel="Quando foi compartilhada" />
      ))}
      <Card>
        <h2>Conhecer o Crescer Bem</h2>
        <p className="small-text">Um app para acompanhar a gestação e o primeiro ano do bebê, com os registros guardados só no aparelho de quem usa.</p>
        <div>
          <Link className="btn tonal" to="hoje">
            Abrir o Crescer Bem
          </Link>
        </div>
      </Card>
    </>
  );
}
