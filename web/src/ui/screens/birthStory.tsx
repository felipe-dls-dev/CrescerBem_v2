// Relato de parto (Hoje → Relato do parto, perfil do bebê): perguntas opcionais, todas puláveis, para a mãe guardar como foi o
// nascimento. Vira um momento do bebê na Jornada. Texto livre dela: o app não avalia nada.

import { useState } from 'react';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { STORY_INTRO, STORY_MAX, STORY_QUESTIONS, STORY_SUPPORT, birthStoryOf, type StoryKey } from '../../domain/birthStory';
import { Card, ConfirmDialog, Loading, showToast } from '../components';
import { useBabyContext } from '../context';
import { TextField } from '../fields';
import { Icon } from '../icons';
import { goBack } from '../router';
import { NoBaby } from './shared';

export function BirthStoryScreen() {
  const { baby } = useBabyContext();
  const state = useLive(async () => (baby && !baby.isMother ? await repos.records.getBirthStory(baby.id!) : null), [baby?.id, baby?.isMother]);
  const [draft, setDraft] = useState<Partial<Record<StoryKey, string>> | null>(null);
  const [clearing, setClearing] = useState(false);

  if (!baby) return <NoBaby>Cadastre o bebê para guardar o relato do parto.</NoBaby>;
  if (baby.isMother) return <NoBaby>O relato do parto fica no perfil do bebê, na Jornada dele. Troque para o perfil do bebê no topo da tela.</NoBaby>;
  if (state.loading) return <Loading />;

  const saved = state.value?.story ?? {};
  const d = { started: saved.started ?? '', who: saved.who ?? '', meeting: saved.meeting ?? '', remember: saved.remember ?? '', ...(draft ?? {}) };
  const hasSaved = !!state.value;

  const save = async () => {
    const result = await repos.records.saveBirthStory(baby.id!, baby.birthDate, baby.birthTime, d);
    setDraft(null);
    showToast(result === 'SAVED' ? 'Relato salvo. Ele aparece na Jornada.' : result === 'REMOVED' ? 'Relato apagado.' : 'Nada para salvar.');
  };

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Relato do parto</h1>
      </header>
      <Card tone="primary">
        <p>{STORY_INTRO}</p>
      </Card>
      <Card>
        {STORY_QUESTIONS.map((q) => (
          <TextField key={q.key} label={`${q.label} (opcional)`} hint={q.hint} value={d[q.key]} onChange={(v) => setDraft({ ...(draft ?? {}), [q.key]: v })} multiline maxLength={STORY_MAX} />
        ))}
        <div className="btn-row">
          <button type="button" className="btn" disabled={draft === null} onClick={() => void save()}>
            Salvar o relato
          </button>
          {hasSaved && (
            <button type="button" className="btn text" onClick={() => setClearing(true)}>
              Apagar o relato
            </button>
          )}
        </div>
        {draft !== null && (
          <p className="small-text" role="status">
            Há mudanças que ainda não foram salvas.
          </p>
        )}
        <p className="small-text muted">O relato fica só neste aparelho e aparece na Jornada de {baby.name}. Ele só sai daqui se você compartilhar a Jornada ou o PDF com os momentos.</p>
      </Card>
      <p className="small-text muted">{STORY_SUPPORT}</p>

      <ConfirmDialog
        open={clearing}
        title="Apagar o relato do parto?"
        message="O que você escreveu será apagado deste aparelho e sai da Jornada."
        confirmLabel="Apagar"
        danger
        onCancel={() => setClearing(false)}
        onConfirm={async () => {
          const moment = birthStoryOf(state.value ? [state.value] : []);
          if (moment) await repos.records.saveBirthStory(baby.id!, baby.birthDate, baby.birthTime, {});
          setDraft(null);
          setClearing(false);
          showToast('Relato apagado.');
        }}
      />
    </>
  );
}
