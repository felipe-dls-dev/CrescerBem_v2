// Tela de quem abriu um link de pacote (#/pacote?d=...): o conteúdo vem do próprio link, é conferido antes de aparecer e
// nunca é gravado sem a pessoa confirmar. Serve ao modo babá (resumo para quem cuida e devolução das anotações).

import { useEffect, useState } from 'react';
import { decodePack, type ReadPack } from '../../domain/pack';
import { CaregiverView } from '../caregiver';
import { NamesVoteImport } from '../namesImport';
import { NamesVoteView } from '../namesVote';
import { Card, Loading } from '../components';
import { Link } from '../link';
import { ReturnImport } from '../returnImport';
import { useRoute } from '../router';

export function PackScreen() {
  const route = useRoute();
  const text = route.params.get('d') ?? '';
  const [state, setState] = useState<{ status: 'loading' } | { status: 'error' } | { status: 'ok'; pack: ReadPack }>({ status: 'loading' });

  useEffect(() => {
    let alive = true;
    setState({ status: 'loading' });
    void decodePack(text).then((pack) => alive && setState(pack ? { status: 'ok', pack } : { status: 'error' }));
    return () => {
      alive = false;
    };
  }, [text]);

  if (state.status === 'loading') return <Loading />;
  if (state.status === 'error') {
    return (
      <Card tone="warn">
        <h1>Este link não abre</h1>
        <p>O link pode ter sido cortado ao ser enviado, ser de uma versão que este app não conhece ou não ser do Crescer Bem. Peça para a pessoa gerar e enviar o link de novo.</p>
        <div>
          <Link className="btn tonal" to="hoje">
            Abrir o Crescer Bem
          </Link>
        </div>
      </Card>
    );
  }
  const { pack } = state;
  switch (pack.kind) {
    case 'caregiver':
      return <CaregiverView key={pack.data.id} pack={pack.data} />;
    case 'caregiver-return':
      return <ReturnImport key={text} ret={pack.data} text={text} />;
    case 'names':
      return <NamesVoteView key={pack.data.id} pack={pack.data} />;
    case 'names-vote':
      return <NamesVoteImport key={text} vote={pack.data} text={text} />;
  }
}
