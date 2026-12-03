// Cartão de emergência (Saúde → Cartão de emergência, ou o card em Hoje): a ficha curta do perfil para mostrar a quem for
// atender, com o PDF para imprimir. Só junta o que a mãe já anotou. Funciona sem internet.

import { useMemo, useState } from 'react';
import { downloadFile } from '../../backup/files';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { now, today } from '../../domain/dates';
import { EMERGENCY_NOTE_MAX, buildEmergencyCard, cleanEmergencyNote, emergencyFileName, isEmergencyCardEmpty } from '../../domain/emergency';
import { NATIONAL_NUMBERS, phoneHref } from '../../domain/contacts';
import { renderEmergencyPdf } from '../../report/emergencyPdf';
import { Card, Loading, showToast } from '../components';
import { useBabyContext } from '../context';
import { TextField } from '../fields';
import { Icon } from '../icons';
import { Link } from '../link';
import { formPath, goBack } from '../router';
import { NoBaby } from './shared';

export function EmergencyScreen() {
  const { baby } = useBabyContext();
  const state = useLive(async () => {
    if (!baby) return null;
    const id = baby.id!;
    const [allergies, doses, contacts, mother] = await Promise.all([repos.allergies.list(id), repos.records.listMedications(id), repos.contacts.list(), repos.mother.get()]);
    return { allergies, doses, contacts, mother: mother ?? null };
  }, [baby?.id]);
  const [noteDraft, setNoteDraft] = useState<string | null>(null);

  const day = today();
  const card = useMemo(() => {
    if (!baby || !state.value) return null;
    const { allergies, doses, contacts, mother } = state.value;
    return buildEmergencyCard({
      baby,
      bloodType: baby.isMother ? mother?.bloodType : baby.bloodType,
      note: baby.isMother ? mother?.emergencyNote : baby.emergencyNote,
      allergies,
      doses,
      contacts,
      today: day,
      now: now(),
    });
  }, [baby, state.value, day]);

  if (!baby) return <NoBaby>Cadastre o perfil para montar o cartão de emergência.</NoBaby>;
  if (state.loading || !state.value || !card) return <Loading />;
  const { mother } = state.value;
  const savedNote = (baby.isMother ? mother?.emergencyNote : baby.emergencyNote) ?? '';
  const note = noteDraft ?? savedNote;

  const saveNote = async () => {
    const clean = cleanEmergencyNote(note);
    if (baby.isMother) await repos.mother.save({ ...(mother ?? {}), emergencyNote: clean });
    else await repos.babies.save({ ...baby, emergencyNote: clean });
    setNoteDraft(null);
    showToast('Observação salva.');
  };

  const pdfFile = () => {
    const pdf = renderEmergencyPdf(card, day);
    return { blob: pdf.output('blob') as Blob, name: emergencyFileName(card.name, day) };
  };
  const canShare = typeof navigator.canShare === 'function' && typeof navigator.share === 'function';

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Cartão de emergência</h1>
      </header>

      <Card tone="primary">
        <p className="overline">{card.isMother ? 'Você' : 'Bebê'}</p>
        <h2 style={{ fontSize: '1.375rem', overflowWrap: 'anywhere' }}>{card.name}</h2>
        {card.ageText && <p>{card.ageText}</p>}
        <p>
          <strong>Tipo sanguíneo:</strong> {card.bloodType ?? 'não informado'}
        </p>
        <div className="btn-row">
          <a className="btn danger" href="tel:192">
            Ligar para o SAMU (192)
          </a>
        </div>
      </Card>

      <Card>
        <h2>Alergias anotadas</h2>
        {card.allergies.length > 0 ? (
          <ul style={{ margin: 0, paddingLeft: 20 }}>
            {card.allergies.map((a) => (
              <li key={a} style={{ overflowWrap: 'anywhere' }}>
                {a}
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">Nenhuma alergia anotada no app.</p>
        )}
        <div className="btn-row">
          <Link className="btn text small" to="alergias">
            Editar alergias
          </Link>
        </div>
      </Card>

      <Card>
        <h2>Remédios com doses agendadas</h2>
        {card.medications.length > 0 ? (
          <ul style={{ margin: 0, paddingLeft: 20 }}>
            {card.medications.map((m) => (
              <li key={m} style={{ overflowWrap: 'anywhere' }}>
                {m}
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">Nenhum remédio com dose agendada por perto.</p>
        )}
        <p className="small-text muted">Vem das doses que você agendou em Saúde → Medicações. Não é a lista de remédios em uso do médico.</p>
      </Card>

      <Card>
        <h2>Informações importantes</h2>
        <TextField
          label="Condições e o que mais quem for atender precisa saber"
          value={note}
          onChange={setNoteDraft}
          multiline
          maxLength={EMERGENCY_NOTE_MAX}
          hint="Texto livre, até 400 letras. Fica só neste aparelho."
        />
        <div className="btn-row">
          <button type="button" className="btn tonal" disabled={noteDraft === null} onClick={() => void saveNote()}>
            Salvar observação
          </button>
        </div>
      </Card>

      <Card>
        <h2>Contatos</h2>
        {card.contacts.length > 0 ? (
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 }}>
            {card.contacts.map((c) => (
              <li key={`${c.label}-${c.name}`} style={{ overflowWrap: 'anywhere' }}>
                <strong>{c.label}:</strong> {c.name}
                {c.notes && <span className="small-text muted"> ({c.notes})</span>}
                {c.phone && (
                  <>
                    {' '}
                    <a href={phoneHref(c.phone)}>
                      {c.phone}
                      <span className="sr-only"> (ligar para {c.name})</span>
                    </a>
                  </>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">Nenhum contato no cartão ainda.</p>
        )}
        <p className="small-text muted">
          {card.isMother ? 'Entram o obstetra, a maternidade escolhida para o parto e o plano de saúde.' : 'Entram o pediatra, o plano de saúde e o banco de leite.'}
        </p>
        <div className="btn-row">
          <Link className="btn text small" to="contatos">
            Editar contatos
          </Link>
          {!card.isMother && (
            <Link className="btn text small" to={formPath({ type: 'BABY', id: baby.id })}>
              Editar tipo sanguíneo
            </Link>
          )}
        </div>
      </Card>

      <Card tone="warn">
        <h2>Telefones de emergência</h2>
        <div className="btn-row">
          {NATIONAL_NUMBERS.map((n) => (
            <a key={n.number} className="btn tonal small" href={`tel:${n.number}`}>
              <span className="sr-only">Ligar para {n.name}: </span>
              {n.name} {n.number}
            </a>
          ))}
        </div>
      </Card>

      <Card>
        <h2>Levar impresso</h2>
        <p className="small-text">Gera uma folha com o cartão dentro de uma moldura tracejada, para imprimir, recortar e guardar na carteira ou na bolsa do bebê.</p>
        {isEmergencyCardEmpty(card) && <p className="small-text muted">O cartão ainda tem pouca informação: anote alergias, contatos e o tipo sanguíneo para ele ajudar de verdade.</p>}
        <div className="btn-row">
          <button
            type="button"
            className="btn"
            onClick={() => {
              const file = pdfFile();
              downloadFile(file.blob, file.name, 'application/pdf');
            }}
          >
            Baixar o PDF do cartão
          </button>
          {canShare && (
            <button
              type="button"
              className="btn tonal"
              onClick={() => {
                const file = pdfFile();
                const shared = new File([file.blob], file.name, { type: 'application/pdf' });
                if (navigator.canShare({ files: [shared] })) navigator.share({ files: [shared], title: 'Cartão de emergência - Crescer Bem' }).catch(() => undefined);
              }}
            >
              Compartilhar
            </button>
          )}
        </div>
        <p className="small-text muted">O PDF tem dados de saúde. Ao compartilhar, escolha com cuidado para quem enviar. O Crescer Bem só junta o que você anotou e não substitui documentos médicos.</p>
      </Card>
    </>
  );
}
