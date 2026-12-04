// Modo babá, do lado da mãe, ao abrir o link de devolução: mostra o que a cuidadora anotou para conferência e só grava o
// que ela escolher, no perfil que ela escolher. Nada é salvo sem ela confirmar.

import { useMemo, useState } from 'react';
import { repos } from '../data/repo';
import { useLive } from '../data/live';
import { checkEntries, describeEntry, entryTime, planImport, type CaregiverReturn } from '../domain/caregiver';
import { dateOf, now, timeOf } from '../domain/dates';
import { Formats, plural } from '../domain/formats';
import { Card, Loading, showToast } from './components';
import { sentBabyId, markImported, wasImported } from './caregiverStore';
import { CheckField, SelectField } from './fields';
import { Link } from './link';
import { navigate } from './router';
import { useBabyContext } from './context';
import { textHash } from '../domain/packFields';

export function ReturnImport({ ret, text }: { ret: CaregiverReturn; text: string }) {
  const { babies, baby: active } = useBabyContext();
  const hash = useMemo(() => textHash(text), [text]);
  const items = useMemo(() => checkEntries(ret.entries, now()), [ret.entries]);
  const [picked, setPicked] = useState<Set<number>>(() => new Set(items.flatMap((it, i) => (it.problem === null ? [i] : []))));
  const [profile, setProfile] = useState<number | null>(null);
  const [again, setAgain] = useState(false);
  const [busy, setBusy] = useState(false);
  const alreadyImported = useMemo(() => wasImported(hash), [hash]);
  const known = useMemo(() => sentBabyId(ret.id), [ret.id]);
  const target = babies.find((b) => b.id === profile) ?? babies.find((b) => b.id === known) ?? (active && !active.isMother ? active : babies[0]);
  const doses = useLive(async () => (target ? repos.records.listMedications(target.id!) : []), [target?.id]);

  if (babies.length === 0) {
    return (
      <Card tone="warn">
        <h1>Anotações de quem cuidou</h1>
        <p>Para importar, cadastre o bebê neste aparelho primeiro.</p>
        <div>
          <Link className="btn tonal" to="hoje">
            Abrir o Crescer Bem
          </Link>
        </div>
      </Card>
    );
  }

  const who = ret.who ?? 'quem cuidou';
  const chosen = [...picked].sort((a, b) => a - b).map((i) => items[i].entry);

  const toggle = (i: number, on: boolean) =>
    setPicked((current) => {
      const next = new Set(current);
      if (on) next.add(i);
      else next.delete(i);
      return next;
    });

  const run = async () => {
    if (!target || chosen.length === 0) return;
    setBusy(true);
    try {
      const plan = planImport(chosen, target.id!, doses.value ?? [], ret.who);
      for (const f of plan.feedings) await repos.records.saveFeeding(f);
      for (const d of plan.diapers) await repos.records.saveDiaper(d);
      for (const s of plan.sleeps) await repos.records.saveSleep(s);
      for (const d of plan.doseUpdates) await repos.records.saveMedication(d);
      for (const d of plan.newDoses) await repos.records.saveMedication(d);
      markImported(hash);
      showToast(`${plural(chosen.length, 'anotação importada', 'anotações importadas')} para ${target.name}.`);
      navigate('alimentacao');
    } catch {
      showToast('Não foi possível importar. Nada foi perdido: tente de novo.');
    } finally {
      setBusy(false);
    }
  };

  if (doses.loading) return <Loading />;

  return (
    <>
      <h1>Anotações de {who}</h1>
      <Card tone="primary">
        <p>
          <strong>Confira antes de guardar.</strong> Estas anotações vieram de um link e foram feitas por {who} em {Formats.date(dateOf(ret.at))} às {Formats.time(timeOf(ret.at))}. Nada foi salvo ainda: só entra no perfil o que você marcar abaixo.
        </p>
        {ret.note && (
          <>
            <p className="overline">Recado</p>
            <p style={{ overflowWrap: 'anywhere', whiteSpace: 'pre-line' }}>{ret.note}</p>
          </>
        )}
      </Card>

      {known === null && (
        <Card tone="warn">
          <p>
            <strong>Este link não foi gerado neste aparelho.</strong> Confira se ele veio de quem você esperava e se o bebê é o certo antes de importar.
          </p>
        </Card>
      )}
      {alreadyImported && (
        <Card tone="warn">
          <p>
            <strong>Você já importou este link.</strong> Importar de novo cria registros repetidos.
          </p>
          <CheckField label="Quero importar mesmo assim" checked={again} onChange={setAgain} />
        </Card>
      )}

      {babies.length > 1 && target && (
        <SelectField label="Importar para o perfil" value={String(target.id)} onChange={(v) => setProfile(Number(v))} options={babies.map((b) => ({ value: String(b.id), label: b.name }))} />
      )}
      {target && ret.baby.trim().toLowerCase() !== target.name.trim().toLowerCase() && (
        <p className="small-text" role="note">
          O link fala de “{ret.baby}” e você vai importar para “{target.name}”. Confira se é o bebê certo.
        </p>
      )}

      <Card>
        <h2>O que foi anotado ({ret.entries.length})</h2>
        {ret.entries.length === 0 ? (
          <p className="muted">Nenhuma anotação neste link.</p>
        ) : (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 10 }}>
            {items.map((it, i) => (
              <li key={i} style={{ overflowWrap: 'anywhere' }}>
                {it.problem === null ? (
                  <CheckField label={`${Formats.shortDate(dateOf(entryTime(it.entry)))} ${Formats.time(timeOf(entryTime(it.entry)))} · ${describeEntry(it.entry)}`} checked={picked.has(i)} onChange={(on) => toggle(i, on)} />
                ) : (
                  <p>
                    <strong>
                      {Formats.shortDate(dateOf(entryTime(it.entry)))} {Formats.time(timeOf(entryTime(it.entry)))} · {describeEntry(it.entry)}
                    </strong>
                    <span className="small-text" style={{ display: 'block' }}>
                      Não pode ser importada: {it.problem}
                    </span>
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="btn-row">
          <button type="button" className="btn" disabled={busy || chosen.length === 0 || (alreadyImported && !again)} onClick={() => void run()}>
            {busy ? 'Importando…' : `Importar ${plural(chosen.length, 'anotação', 'anotações')}`}
          </button>
          <Link className="btn text" to="hoje">
            Não importar
          </Link>
        </div>
        <p className="small-text muted">Cada registro importado leva a observação “Anotado por {who} (modo babá)”. Dá para editar ou apagar depois, como qualquer outro.</p>
      </Card>
    </>
  );
}
