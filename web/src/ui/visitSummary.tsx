// Resumo desde a última consulta: o que foi anotado depois da última consulta feita, na tela e em PDF.
// Aparece em Relatórios (aba "Consulta") e dentro do formulário da consulta. Nada é enviado: o PDF é feito no aparelho.

import { useMemo, useState, type ReactNode } from 'react';
import { downloadFile } from '../backup/files';
import { repos } from '../data/repo';
import { useLive } from '../data/live';
import { now, today } from '../domain/dates';
import type { ReportBlock, ReportDocument } from '../domain/report';
import type { Baby } from '../domain/types';
import { buildVisitSummary, doneVisits, visitChoiceLabel, visitStartDay, visitSummaryFileName } from '../domain/visitSummary';
import { Card, Loading, Section } from './components';
import { useBabyContext } from './context';
import { SelectField } from './fields';
import { Icon } from './icons';

const plain = { listStyle: 'none', margin: 0, padding: 0, display: 'grid', gap: 8 } as const;

/** Mostra um bloco de relatório na tela. Tabelas viram listas (uma linha por item), para caberem em tela estreita. */
function BlockView({ block, headers }: { block: ReportBlock; headers?: string[] }) {
  if (block.kind === 'paragraph') return <p style={{ overflowWrap: 'anywhere' }}>{block.text}</p>;
  if (block.kind !== 'table') return null;
  return (
    <ul style={plain}>
      {block.rows.map((row, i) => (
        <li key={i} style={{ overflowWrap: 'anywhere' }}>
          <strong>{row[0]}</strong>
          {row.slice(1).map((cell, j) =>
            cell === '' ? null : (
              <span key={j} className="small-text" style={{ display: 'block' }}>
                {(headers ?? block.headers)[j + 1]}: {cell}
              </span>
            ),
          )}
        </li>
      ))}
    </ul>
  );
}

/** Agrupa parágrafos seguidos que começam com "- " numa lista. */
function Blocks({ blocks }: { blocks: ReportBlock[] }) {
  const out: ReactNode[] = [];
  let i = 0;
  while (i < blocks.length) {
    const b = blocks[i];
    if (b.kind === 'paragraph' && b.text.startsWith('- ')) {
      const items: string[] = [];
      while (i < blocks.length) {
        const n = blocks[i];
        if (n.kind !== 'paragraph' || !n.text.startsWith('- ')) break;
        items.push(n.text.slice(2));
        i++;
      }
      out.push(
        <ul key={`l${i}`} style={{ margin: 0, paddingLeft: 20 }}>
          {items.map((t, k) => (
            <li key={k} style={{ overflowWrap: 'anywhere' }}>
              {t}
            </li>
          ))}
        </ul>,
      );
      continue;
    }
    out.push(<BlockView key={`b${i}`} block={b} />);
    i++;
  }
  return <>{out}</>;
}

export function DocumentView({ doc }: { doc: ReportDocument }) {
  return (
    <>
      <Card tone="primary">
        <h2 style={{ fontSize: '1.25rem' }}>{doc.title}</h2>
        {doc.headerLines.map((l) => (
          <p key={l} style={{ overflowWrap: 'anywhere' }}>
            {l}
          </p>
        ))}
      </Card>
      {doc.sections.map((s) => (
        <Card key={s.title}>
          <h3>{s.title}</h3>
          <Blocks blocks={s.blocks} />
        </Card>
      ))}
      <p className="small-text muted">{doc.footer}</p>
    </>
  );
}

/** O resumo de um perfil: escolhe a consulta de partida (a última feita, por padrão) e oferece o PDF. */
export function VisitSummaryPanel({ owner }: { owner: Baby }) {
  const day = today();
  const [choice, setChoice] = useState('last');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const appointments = useLive(() => repos.records.listAppointments(owner.id!), [owner.id]).value;
  const done = useMemo(() => (appointments ? doneVisits(appointments, day) : []), [appointments, day]);
  const since = choice === 'last' ? (done[0] ?? null) : (done.find((v) => String(v.id) === choice) ?? done[0] ?? null);
  const start = visitStartDay(since, day);

  const loaded = useLive(async () => {
    if (!appointments) return null;
    const [report, vaccines] = await Promise.all([repos.timeline.loadReportData(owner.id!, start, day, false), repos.records.listVaccines(owner.id!)]);
    return { report, vaccines };
  }, [owner.id, start, day, appointments]).value;

  const doc = useMemo(() => {
    if (!appointments || !loaded) return null;
    const { report, vaccines } = loaded;
    return buildVisitSummary({
      baby: owner,
      since,
      appointments,
      measurements: report.growthHistory ?? report.measurements,
      vaccines,
      healthEvents: report.healthEvents,
      feedings: report.feedings,
      medications: report.medications,
      sleeps: report.sleeps,
      diapers: report.diapers,
      temperatures: report.temperatures,
      milestones: report.milestones ?? [],
      allergies: report.allergies ?? [],
      questions: report.questions ?? [],
      today: day,
      now: now(),
    });
  }, [owner, since, appointments, loaded, day]);

  if (!appointments || !doc) return <Loading />;

  const makePdf = async () => {
    setBusy(true);
    setError(null);
    try {
      // O gerador de PDF só é carregado quando a mãe pede o arquivo.
      const { renderReportPdf } = await import('../report/pdfReport');
      const { pdf } = await renderReportPdf(doc, null);
      return { blob: pdf.output('blob') as Blob, name: visitSummaryFileName(owner.name, day) };
    } catch {
      setError('Não foi possível gerar o PDF. Tente de novo.');
      return null;
    } finally {
      setBusy(false);
    }
  };
  const canShare = typeof navigator.canShare === 'function' && typeof navigator.share === 'function';

  return (
    <>
      <p className="muted">O que foi anotado desde a última consulta feita, para levar à próxima. Mostra só o que você registrou, sem interpretar.</p>
      {done.length > 1 && (
        <SelectField
          label="Contar a partir da consulta"
          value={String(since?.id)}
          onChange={setChoice}
          options={done.map((v) => ({ value: String(v.id), label: visitChoiceLabel(v) }))}
        />
      )}
      <DocumentView doc={doc} />
      {error && (
        <div className="error-summary" role="alert">
          {error}
        </div>
      )}
      <Card>
        <h3>Levar ao profissional</h3>
        <div className="btn-row">
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={async () => {
              const file = await makePdf();
              if (file) downloadFile(file.blob, file.name, 'application/pdf');
            }}
          >
            <Icon name="download" size={20} />
            {busy ? 'Gerando…' : 'Baixar o PDF do resumo'}
          </button>
          {canShare && (
            <button
              type="button"
              className="btn outline"
              disabled={busy}
              onClick={async () => {
                const file = await makePdf();
                if (!file) return;
                const shared = new File([file.blob], file.name, { type: 'application/pdf' });
                if (navigator.canShare({ files: [shared] })) navigator.share({ files: [shared], title: 'Resumo desde a última consulta - Crescer Bem' }).catch(() => undefined);
              }}
            >
              <Icon name="open" size={20} />
              Compartilhar
            </button>
          )}
        </div>
        <p className="small-text muted">O PDF é criado neste aparelho e tem dados de saúde. Ao compartilhar, escolha com cuidado para quem enviar.</p>
      </Card>
    </>
  );
}

/** No formulário da consulta: o resumo fica fechado e só carrega quando a mãe abre. */
export function VisitSummaryDetails({ babyId }: { babyId: number }) {
  const { owners } = useBabyContext();
  const [open, setOpen] = useState(false);
  const owner = owners.find((b) => b.id === babyId);
  if (!owner) return null;
  return (
    <Section title="Resumo desde a última consulta" subtitle="Veja o que foi anotado antes de ir" onToggle={setOpen}>
      {open && <VisitSummaryPanel owner={owner} />}
    </Section>
  );
}
