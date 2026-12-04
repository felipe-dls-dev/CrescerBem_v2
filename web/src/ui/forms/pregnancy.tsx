// Formulários da gestação: cadastro/edição (com o perfil da mãe) e "o bebê nasceu".

import { useState } from 'react';
import { Prefs } from '../../data/prefs';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { today } from '../../domain/dates';
import { Formats } from '../../domain/formats';
import { Gestation, datingMethodLabel, type DatingInput, type DatingMethod } from '../../domain/gestation';
import { DATING_METHODS, MOTHER_OWNER, type Pregnancy } from '../../domain/types';
import { Card, Loading, showToast } from '../components';
import { CheckField, ChoiceChips, DateField, SelectField, TextField, TimeField } from '../fields';
import { Link } from '../link';
import { navigate } from '../router';
import { FormPage, nz } from './common';

const BLOOD_TYPES = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export function PregnancyForm() {
  const state = useLive(async () => ({ pregnancy: await repos.pregnancies.active(), mother: await repos.mother.get() }), []);
  if (state.loading || !state.value) return <Loading />;
  return <PregnancyBody initial={state.value.pregnancy} initialName={state.value.mother?.name ?? ''} initialBlood={state.value.mother?.bloodType ?? ''} />;
}

function PregnancyBody({ initial, initialName, initialBlood }: { initial?: Pregnancy; initialName: string; initialBlood: string }) {
  const [motherName, setMotherName] = useState(initialName);
  const [bloodType, setBloodType] = useState(initialBlood);
  const [babyName, setBabyName] = useState(initial?.babyName ?? '');
  const [babiesCount, setBabiesCount] = useState(String(initial?.babiesCount ?? 1));
  const [method, setMethod] = useState<DatingMethod>(initial?.method ?? 'LMP');
  const [lmp, setLmp] = useState(initial?.lmp ?? '');
  const [usDate, setUsDate] = useState(initial?.ultrasoundDate ?? '');
  const [usWeeks, setUsWeeks] = useState(initial?.ultrasoundWeeks != null ? String(initial.ultrasoundWeeks) : '');
  const [usDays, setUsDays] = useState(initial?.ultrasoundDays != null ? String(initial.ultrasoundDays) : '');
  const [dueDate, setDueDate] = useState(initial?.dueDate ?? '');
  const day = today();

  const dating: DatingInput = { method, lmp, ultrasoundDate: usDate, ultrasoundWeeks: usWeeks, ultrasoundDays: usDays, dueDate };
  const due = Gestation.resolveDue(dating);
  const datingError = Gestation.datingError(dating, day);
  const errors = [datingError].filter(Boolean) as string[];

  return (
    <FormPage
      title={initial ? 'Dados da gestação' : 'Cadastrar gestação'}
      errors={errors}
      onSave={async () => {
        await repos.mother.save({ name: nz(motherName), bloodType: nz(bloodType) });
        const wasNew = !initial;
        await repos.pregnancies.save({
          ...(initial ?? { status: 'ACTIVE' as const }),
          babyName: nz(babyName),
          babiesCount: Number(babiesCount),
          method,
          lmp: method === 'LMP' ? lmp : null,
          ultrasoundDate: method === 'ULTRASOUND' ? usDate : null,
          ultrasoundWeeks: method === 'ULTRASOUND' ? Number(usWeeks) : null,
          ultrasoundDays: method === 'ULTRASOUND' ? Number(usDays || 0) : null,
          dueDate: due!,
        });
        // Gestação nova: o tour da gestação começa ao chegar em Hoje (para quem ainda não o viu).
        if (wasNew && Prefs.getTour('gestacao') !== 'done') Prefs.setTour('pending', 'gestacao');
        showToast(wasNew ? 'Gestação cadastrada.' : 'Dados salvos.');
        navigate('hoje');
      }}
    >
      <p className="muted">O Crescer Bem só calcula as datas. A data provável do parto oficial é a que a equipe do pré-natal informar.</p>

      <TextField label="Como você quer ser chamada (opcional)" value={motherName} onChange={setMotherName} autoFocus={!initial} />
      <SelectField label="Seu tipo sanguíneo (opcional)" value={bloodType} onChange={setBloodType} options={BLOOD_TYPES.map((t) => ({ value: t, label: t || 'Não informar' }))} />

      <TextField label="Nome ou apelido do bebê (opcional)" value={babyName} onChange={setBabyName} hint="Pode ser mudado depois, quando o bebê nascer." />
      <ChoiceChips
        legend="Quantos bebês"
        value={babiesCount}
        onChange={(v) => v && setBabiesCount(v)}
        options={[
          { value: '1', label: 'Um bebê' },
          { value: '2', label: 'Gêmeos' },
          { value: '3', label: 'Trigêmeos' },
        ]}
      />

      <ChoiceChips
        legend="Como calcular a data do parto"
        value={method}
        onChange={(v) => v && setMethod(v)}
        options={DATING_METHODS.map((m) => ({ value: m, label: datingMethodLabel[m] }))}
      />
      {method === 'LMP' && <DateField label="Primeiro dia da última menstruação" value={lmp} onChange={setLmp} required max={day} />}
      {method === 'ULTRASOUND' && (
        <>
          <DateField label="Data do ultrassom" value={usDate} onChange={setUsDate} required max={day} />
          <div className="field-row">
            <TextField label="Semanas no ultrassom" value={usWeeks} onChange={setUsWeeks} required />
            <TextField label="Dias (0 a 6)" value={usDays} onChange={setUsDays} />
          </div>
        </>
      )}
      {method === 'DUE_DATE' && <DateField label="Data provável do parto" value={dueDate} onChange={setDueDate} required />}

      {due !== null && !datingError && (
        <Card tone="primary">
          <p role="status">
            Você está com <strong>{Gestation.describe(due, day)}</strong>. Data provável do parto: <strong>{Formats.date(due)}</strong>.
          </p>
        </Card>
      )}
    </FormPage>
  );
}

export function BirthForm() {
  const state = useLive(() => repos.pregnancies.active(), []);
  if (state.loading) return <Loading />;
  if (!state.value) {
    return (
      <Card>
        <p>Não há gestação em andamento. Cadastre a gestação primeiro, ou cadastre o bebê direto.</p>
        <div className="btn-row">
          <Link className="btn" to="gestacao/editar">
            Cadastrar gestação
          </Link>
          <Link className="btn tonal" to="form/BABY">
            Cadastrar bebê
          </Link>
        </div>
      </Card>
    );
  }
  return <BirthBody pregnancy={state.value} />;
}

function BirthBody({ pregnancy }: { pregnancy: Pregnancy }) {
  const count = pregnancy.babiesCount;
  const base = pregnancy.babyName?.trim() ?? '';
  const [names, setNames] = useState<string[]>(() => Array.from({ length: count }, (_, i) => (count === 1 ? base : base ? `${base} ${i + 1}` : '')));
  const [birthDate, setBirthDate] = useState(today());
  const [birthTime, setBirthTime] = useState('');
  const [addVaccines, setAddVaccines] = useState(true);
  const day = today();
  // Os nomes favoritos da lista de nomes vêm como sugestão (um toque preenche o primeiro campo vazio).
  const favorites = useLive(async () => (await repos.names.list(MOTHER_OWNER)).filter((n) => n.favorite).map((n) => n.name), []).value ?? [];

  const errors = [
    names.some((n) => !n.trim()) && (count === 1 ? 'Informe o nome ou um apelido do bebê.' : 'Informe o nome ou apelido de cada bebê.'),
    !birthDate && 'Informe a data de nascimento.',
    birthDate > day && 'A data de nascimento não pode estar no futuro.',
  ].filter(Boolean) as string[];

  return (
    <FormPage
      title={count === 1 ? 'O bebê nasceu' : 'Os bebês nasceram'}
      saveLabel="Cadastrar e começar"
      errors={errors}
      onSave={async () => {
        await repos.pregnancies.giveBirth(
          pregnancy,
          names.map((n) => ({ name: n.trim(), birthDate, birthTime: birthTime || null })),
          addVaccines,
        );
        // O tour do bebê começa para quem ainda não o viu.
        if (Prefs.getTour('bebe') !== 'done') Prefs.setTour('pending', 'bebe');
        showToast('Parabéns! O cadastro do bebê foi criado.');
        navigate('hoje');
      }}
    >
      <p className="muted">Parabéns! A gestação vira o cadastro {count === 1 ? 'do bebê' : 'dos bebês'}, e você segue acompanhando tudo por aqui.</p>
      {favorites.length > 0 && (
        <ChoiceChips
          legend="Nomes favoritos da sua lista"
          value={names.find((n) => favorites.includes(n)) ?? null}
          onChange={(v) => {
            if (!v) return;
            setNames((list) => {
              const at = list.findIndex((n) => !n.trim());
              return list.map((x, j) => (j === (at === -1 ? 0 : at) ? v : x));
            });
          }}
          options={favorites.map((f) => ({ value: f, label: f }))}
        />
      )}
      {names.map((n, i) => (
        <TextField
          key={i}
          label={count === 1 ? 'Nome ou apelido do bebê' : `Nome ou apelido do bebê ${i + 1}`}
          value={n}
          onChange={(v) => setNames((list) => list.map((x, j) => (j === i ? v : x)))}
          required
          autoFocus={i === 0}
        />
      ))}
      <div className="field-row">
        <DateField label="Data de nascimento" value={birthDate} onChange={setBirthDate} required max={day} />
        <TimeField label="Hora (opcional)" value={birthTime} onChange={setBirthTime} />
      </div>
      <CheckField
        label="Adicionar calendário de vacinas sugerido"
        hint="Você pode editar ou apagar cada vacina depois. A caderneta e o pediatra são a referência oficial."
        checked={addVaccines}
        onChange={setAddVaccines}
      />
    </FormPage>
  );
}
