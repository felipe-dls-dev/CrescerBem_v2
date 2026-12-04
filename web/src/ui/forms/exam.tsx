// Formulário de exame do pré-natal (do perfil da mãe): nome, período, data do pedido, data em que foi feito, o resultado como
// o laboratório entregou (texto livre), uma observação e fotos do laudo. O app não interpreta resultado nem traz valores de referência.

import { useState } from 'react';
import { repos } from '../../data/repo';
import { EXAM_PERIOD_LABEL, EXAMS_SOURCE } from '../../content/exams';
import { EXAM_LIMITS, cleanExamName, cleanExamNotes, cleanExamResult, examErrors, suggestionByKey } from '../../domain/exams';
import { today } from '../../domain/dates';
import { EXAM_PERIODS, MOTHER_OWNER, type Exam, type ExamPeriodKey } from '../../domain/types';
import { Card, Loading, showToast } from '../components';
import { useBabyContext } from '../context';
import { ChoiceChips, DateField, TextField } from '../fields';
import { Link } from '../link';
import { PhotoAttachments, usePhotoDraft } from '../photos';
import { goBack, type FormTarget } from '../router';
import { toastDeleted } from '../undo';
import { FormPage, useLoaded } from './common';

export function ExamForm({ target }: { target: FormTarget }) {
  const { baby } = useBabyContext();
  const { loading, value } = useLoaded(target.id, repos.records.getExam);
  if (loading) return <Loading />;
  if (!baby?.isMother && !value) {
    return (
      <Card>
        <p>Os exames do pré-natal são do perfil da mãe. Troque para o seu perfil no topo da tela, ou cadastre a gestação.</p>
        <Link className="btn" to="exames">
          Ver os exames
        </Link>
      </Card>
    );
  }
  return <ExamBody target={target} initial={value} />;
}

const asPeriod = (v: string | undefined): ExamPeriodKey | undefined => EXAM_PERIODS.find((p) => p === v);

function ExamBody({ target, initial }: { target: FormTarget; initial?: Exam }) {
  const suggestion = suggestionByKey(target.examKey);
  const [name, setName] = useState(initial?.name ?? suggestion?.name ?? '');
  const [period, setPeriod] = useState<ExamPeriodKey>(initial?.period ?? asPeriod(target.preset) ?? 'T1');
  const [requested, setRequested] = useState(initial?.requestedDate ?? '');
  const [done, setDone] = useState(initial?.doneDate ?? '');
  const [result, setResult] = useState(initial?.result ?? '');
  const [notes, setNotes] = useState(initial?.notes ?? '');
  const photos = usePhotoDraft('EXAM', initial?.id);
  const day = today();
  const errors = examErrors({ name, requestedDate: requested, doneDate: done }, day);

  return (
    <FormPage
      title={initial ? 'Editar exame' : 'Novo exame'}
      errors={errors}
      onSave={async () => {
        const item: Exam = {
          ...(initial ?? {}),
          babyId: MOTHER_OWNER,
          key: initial?.key ?? suggestion?.key ?? null,
          name: cleanExamName(name)!,
          period,
          requestedDate: requested || null,
          doneDate: done || null,
          result: cleanExamResult(result),
          notes: cleanExamNotes(notes),
        };
        const id = await repos.records.saveExam(item);
        await photos.commit(MOTHER_OWNER, id);
        showToast('Exame salvo.');
        goBack();
      }}
      onDelete={
        initial
          ? async () => {
              toastDeleted('Exame excluído.', await repos.records.delete('EXAM', initial.id!));
              goBack();
            }
          : undefined
      }
    >
      <TextField label="Exame" value={name} onChange={setName} maxLength={EXAM_LIMITS.name} required autoFocus={!initial} />
      {suggestion?.note && <p className="small-text muted">Segundo a caderneta: {suggestion.note}. Fonte: {EXAMS_SOURCE}.</p>}
      <ChoiceChips legend="Fase da gestação" value={period} onChange={(v) => v && setPeriod(v)} options={EXAM_PERIODS.map((p) => ({ value: p, label: EXAM_PERIOD_LABEL[p] }))} />
      <div className="field-row">
        <DateField label="Data do pedido (opcional)" value={requested} onChange={setRequested} />
        <DateField label="Data em que foi feito (opcional)" value={done} onChange={setDone} max={day} />
      </div>
      <TextField
        label="Resultado (opcional)"
        value={result}
        onChange={setResult}
        multiline
        maxLength={EXAM_LIMITS.result}
        hint="Copie do laudo como o laboratório escreveu. O Crescer Bem não interpreta resultados: quem explica é a sua equipe."
      />
      <TextField label="Observação (opcional)" value={notes} onChange={setNotes} multiline maxLength={EXAM_LIMITS.notes} />
      <PhotoAttachments draft={photos} hint="Foto do pedido ou do laudo. Fica só neste aparelho." />
    </FormPage>
  );
}
