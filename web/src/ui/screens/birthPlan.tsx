// Plano de parto (Gestação → Plano de parto): a mãe marca o que deseja, com as frases do modelo da Caderneta Brasileira da
// Gestante, escreve o que quiser e baixa um PDF para levar à maternidade. É uma carta de intenções: o app não sugere o que
// escolher. Tudo fica só neste aparelho.

import { useState } from 'react';
import { downloadFile } from '../../backup/files';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { BIRTH_PLAN_GROUPS, BIRTH_PLAN_NOTE, BIRTH_PLAN_SOURCE } from '../../content/birthPlan';
import { BIRTH_PLAN_LIMITS, birthPlanFileName, buildBirthPlanDocument, isBirthPlanEmpty } from '../../domain/birthPlan';
import { now, today } from '../../domain/dates';
import { MOTHER_OWNER } from '../../domain/types';
import { Card, ConfirmDialog, Loading, showToast } from '../components';
import { CheckField, TextField } from '../fields';
import { Icon } from '../icons';
import { goBack } from '../router';
import { NoBaby } from './shared';

interface Draft {
  preferredName: string;
  companion: string;
  support: string;
  wishes: string[];
  other: string;
}

export function BirthPlanScreen() {
  const state = useLive(async () => ({ mother: (await repos.mother.get()) ?? null, pregnancy: (await repos.pregnancies.latest()) ?? null, plan: await repos.birthPlans.get(MOTHER_OWNER) }), []);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [clearing, setClearing] = useState(false);
  const [busy, setBusy] = useState(false);

  if (state.loading || !state.value) return <Loading />;
  const { mother, pregnancy, plan } = state.value;
  if (!mother) return <NoBaby>O plano de parto é da gestação. Cadastre a gestação para usar.</NoBaby>;

  const saved: Draft = { preferredName: plan.preferredName ?? '', companion: plan.companion ?? '', support: plan.support ?? '', wishes: plan.wishes, other: plan.other ?? '' };
  const d = draft ?? saved;
  const edit = (patch: Partial<Draft>) => setDraft({ ...d, ...patch });
  const toggle = (key: string, on: boolean) => edit({ wishes: on ? [...d.wishes, key] : d.wishes.filter((k) => k !== key) });
  const count = d.wishes.length;

  const save = async () => {
    await repos.birthPlans.save(MOTHER_OWNER, d);
    setDraft(null);
    showToast('Plano de parto salvo.');
  };

  const pdf = async () => {
    setBusy(true);
    try {
      await repos.birthPlans.save(MOTHER_OWNER, d); // o PDF sempre sai do que está na tela
      setDraft(null);
      const current = await repos.birthPlans.get(MOTHER_OWNER);
      const doc = buildBirthPlanDocument(current, { motherName: mother.name?.trim() || null, dueDate: pregnancy?.dueDate ?? null, now: now() });
      // O gerador de PDF só é carregado quando a mãe pede o arquivo.
      const { renderReportPdf } = await import('../../report/pdfReport');
      const { pdf: file } = await renderReportPdf(doc, null);
      downloadFile(file.output('blob') as Blob, birthPlanFileName(mother.name ?? null, today()), 'application/pdf');
    } catch {
      showToast('Não foi possível gerar o PDF. Tente de novo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Plano de parto</h1>
      </header>

      <Card tone="primary">
        <p>Marque o que você deseja e escreva o que quiser. Depois, converse sobre o plano com a equipe do pré-natal e leve o PDF para a maternidade.</p>
        <p className="small-text">{BIRTH_PLAN_NOTE}</p>
      </Card>

      <Card>
        <h2>Quem acompanha</h2>
        <TextField label="Como você prefere ser chamada (opcional)" value={d.preferredName} onChange={(v) => edit({ preferredName: v })} maxLength={BIRTH_PLAN_LIMITS.person} />
        <TextField label="Acompanhante no trabalho de parto, parto e pós-parto (opcional)" value={d.companion} onChange={(v) => edit({ companion: v })} maxLength={BIRTH_PLAN_LIMITS.person} />
        <TextField
          label="Doula, parteira, enfermeira obstétrica ou obstetriz (opcional)"
          value={d.support}
          onChange={(v) => edit({ support: v })}
          maxLength={BIRTH_PLAN_LIMITS.person}
          hint="Parteira tradicional, indígena ou quilombola, se for o caso."
        />
      </Card>

      {BIRTH_PLAN_GROUPS.map((group) => (
        <Card key={group.key}>
          <fieldset className="field" style={{ margin: 0 }}>
            <legend>
              <h2 style={{ display: 'inline' }}>{group.title}</h2>
            </legend>
            {group.options.map((option) => (
              <CheckField key={option.key} label={option.text} checked={d.wishes.includes(option.key)} onChange={(on) => toggle(option.key, on)} />
            ))}
          </fieldset>
        </Card>
      ))}

      <Card>
        <h2>Outras considerações</h2>
        <TextField label="O que mais você quer que a equipe saiba (opcional)" value={d.other} onChange={(v) => edit({ other: v })} multiline maxLength={BIRTH_PLAN_LIMITS.other} />
      </Card>

      <Card>
        <p aria-live="polite">{count === 0 ? 'Nenhuma opção marcada.' : count === 1 ? '1 opção marcada.' : `${count} opções marcadas.`}</p>
        <div className="btn-row">
          <button type="button" className="btn" disabled={draft === null} onClick={() => void save()}>
            Salvar plano
          </button>
          <button type="button" className="btn tonal" disabled={busy} onClick={() => void pdf()}>
            <Icon name="download" size={20} />
            {busy ? 'Gerando…' : 'Baixar o PDF do plano'}
          </button>
          <button type="button" className="btn text" disabled={isBirthPlanEmpty({ ...plan, ...d, companion: d.companion || null, support: d.support || null, preferredName: d.preferredName || null, other: d.other || null })} onClick={() => setClearing(true)}>
            Limpar o plano
          </button>
        </div>
        {draft !== null && <p className="small-text" role="status">Há mudanças que ainda não foram salvas.</p>}
        <p className="small-text muted">O plano fica só neste aparelho. O PDF é criado aqui e tem dados pessoais: ao compartilhar, escolha com cuidado para quem enviar. Fonte do modelo: {BIRTH_PLAN_SOURCE}.</p>
      </Card>

      <ConfirmDialog
        open={clearing}
        title="Limpar o plano de parto?"
        message="As opções marcadas e os textos serão apagados deste aparelho."
        confirmLabel="Limpar"
        danger
        onCancel={() => setClearing(false)}
        onConfirm={async () => {
          await repos.birthPlans.clear(MOTHER_OWNER);
          setDraft(null);
          setClearing(false);
          showToast('Plano de parto apagado.');
        }}
      />
    </>
  );
}
