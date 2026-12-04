// Modo babá (Hoje → Modo babá), do lado da mãe: escolhe o que vai no resumo para quem vai cuidar do bebê e gera um link
// (os dados vão dentro do próprio link; nada passa por servidor). Depois, abre o link de devolução para conferir e
// importar o que a pessoa anotou. A mãe lê o aviso e confirma antes de gerar.

import { useState } from 'react';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { CG, buildCaregiverPack } from '../../domain/caregiver';
import { contactKindLabel } from '../../domain/contacts';
import { now } from '../../domain/dates';
import { PACK_LIMITS, encodePack, packUrl } from '../../domain/pack';
import { newPackId } from '../../domain/packFields';
import { Card, Loading } from '../components';
import { rememberSent } from '../caregiverStore';
import { useBabyContext } from '../context';
import { CheckField, TextField } from '../fields';
import { Icon } from '../icons';
import { LinkBox } from '../linkBox';
import { goBack, navigate } from '../router';
import { NoBaby } from './shared';

export function BabysitterScreen() {
  const { baby } = useBabyContext();
  const state = useLive(async () => {
    if (!baby || baby.isMother) return null;
    const id = baby.id!;
    const [feedings, sleeps, doses, allergies, contacts] = await Promise.all([repos.records.listFeedings(id), repos.records.listSleeps(id), repos.records.listMedications(id), repos.allergies.list(id), repos.contacts.list()]);
    return { feedings, sleeps, doses, allergies, contacts };
  }, [baby?.id, baby?.isMother]);
  const [feeds, setFeeds] = useState(true);
  const [sleeps, setSleeps] = useState(true);
  const [doses, setDoses] = useState(true);
  const [allergies, setAllergies] = useState(true);
  const [contactIds, setContactIds] = useState<number[]>([]);
  const [note, setNote] = useState('');
  const [understood, setUnderstood] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ url: string } | { error: string } | null>(null);
  const [pasted, setPasted] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);

  if (!baby) return <NoBaby>Cadastre o bebê para usar o modo babá.</NoBaby>;
  if (baby.isMother) return <NoBaby>O modo babá é para o bebê. Troque para o perfil do bebê no topo da tela.</NoBaby>;
  if (state.loading || !state.value) return <Loading />;
  const data = state.value;
  const reset = () => setResult(null);

  const generate = async () => {
    setBusy(true);
    try {
      const id = newPackId();
      const pack = buildCaregiverPack({ baby, ...data, now: now() }, { feeds, sleeps, doses, allergies, contactIds, note }, id);
      const url = packUrl(window.location.href, await encodePack('caregiver', pack));
      if (url.length > PACK_LIMITS.url) setResult({ error: 'O resumo ficou grande demais para um link. Tire algumas informações e gere de novo.' });
      else {
        rememberSent(id, baby.id!);
        setResult({ url });
      }
    } catch {
      setResult({ error: 'Não foi possível gerar o link neste aparelho.' });
    } finally {
      setBusy(false);
    }
  };

  const openPasted = () => {
    const match = /#\/pacote\?d=([A-Za-z0-9_-]+)/.exec(pasted) ?? /^([zj][A-Za-z0-9_-]+)$/.exec(pasted.trim());
    if (!match) {
      setPasteError('Esse texto não parece um link do Crescer Bem. Cole o link inteiro que a pessoa enviou.');
      return;
    }
    setPasteError(null);
    navigate(`pacote?d=${match[1]}`);
  };

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Modo babá</h1>
      </header>
      <p className="muted">
        Manda um resumo do dia de {baby.name} para quem vai cuidar dele, por um link: a pessoa abre no celular, sem cadastro, e pode devolver o que anotou para você conferir.
      </p>

      <Card>
        <h2>O que vai no resumo</h2>
        <CheckField label="Últimas mamadas e refeições" hint={`${Math.min(data.feedings.length, CG.feeds)} mais recente(s)`} checked={feeds} onChange={(v) => { setFeeds(v); reset(); }} />
        <CheckField label="Últimos sonos" hint={`${Math.min(data.sleeps.length, CG.sleeps)} mais recente(s)`} checked={sleeps} onChange={(v) => { setSleeps(v); reset(); }} />
        <CheckField label="Remédios agendados para hoje" hint="A pessoa pode marcar “Dei”; o app não calcula dose nem horário." checked={doses} onChange={(v) => { setDoses(v); reset(); }} />
        <CheckField label="Alergias" hint={data.allergies.length === 0 ? 'Nenhuma anotada: a pessoa verá que a família não anotou nenhuma.' : data.allergies.map((a) => a.name).join(', ')} checked={allergies} onChange={(v) => { setAllergies(v); reset(); }} />
        {data.contacts.length > 0 && (
          <fieldset className="field">
            <legend>Contatos (o nome e o telefone vão no link)</legend>
            {data.contacts.map((c) => (
              <CheckField
                key={c.id}
                label={`${contactKindLabel[c.kind]}: ${c.name}`}
                checked={contactIds.includes(c.id!)}
                onChange={(on) => {
                  setContactIds((list) => (on ? [...list, c.id!] : list.filter((x) => x !== c.id)));
                  reset();
                }}
              />
            ))}
          </fieldset>
        )}
        <TextField label="Recado (opcional)" value={note} onChange={(v) => { setNote(v); reset(); }} multiline maxLength={CG.note} hint="Ex.: a mamadeira fica na geladeira; ele costuma dormir às 13h." />
      </Card>

      <Card tone="warn">
        <h2>Antes de gerar</h2>
        <p className="small-text">
          O link leva dados de saúde do bebê (e telefones de outras pessoas, se você marcar contatos). Os dados vão dentro do próprio link e não passam por nenhum servidor do Crescer Bem, mas qualquer pessoa que tiver o link vê o conteúdo, e os aplicativos de mensagem guardam o que é enviado. Envie só para quem vai cuidar do bebê. O link é uma foto de agora: não atualiza sozinho.
        </p>
        <CheckField label="Entendi e vou enviar só para quem cuida do bebê" checked={understood} onChange={(v) => { setUnderstood(v); reset(); }} />
        <div className="btn-row">
          <button type="button" className="btn" disabled={busy || !understood} onClick={() => void generate()}>
            {busy ? 'Gerando…' : 'Gerar link'}
          </button>
        </div>
        {result && 'error' in result && (
          <p role="alert" style={{ fontWeight: 600 }}>
            {result.error}
          </p>
        )}
        {result && 'url' in result && (
          <>
            <p style={{ fontWeight: 600 }}>Link pronto.</p>
            <LinkBox url={result.url} label="Link para quem vai cuidar" shareTitle={`Cuidando de ${baby.name}`} />
          </>
        )}
      </Card>

      <Card>
        <h2>Quando a pessoa devolver</h2>
        <p className="small-text">Se quem cuidou mandou um link de volta, abra-o neste aparelho: ele abre a tela de conferência, onde você escolhe o que guardar. Se preferir, cole o link aqui.</p>
        <TextField label="Link recebido" value={pasted} onChange={(v) => { setPasted(v); setPasteError(null); }} error={pasteError} maxLength={PACK_LIMITS.url} />
        <div className="btn-row">
          <button type="button" className="btn tonal" disabled={pasted.trim() === ''} onClick={openPasted}>
            Abrir para conferir
          </button>
        </div>
      </Card>
    </>
  );
}
