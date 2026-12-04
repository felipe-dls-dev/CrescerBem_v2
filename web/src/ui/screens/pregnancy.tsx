// Telas da gestação: cartão-resumo (usado em Hoje), Hoje só da gestação e a tela "Gestação".

import { useState } from 'react';
import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import { today } from '../../domain/dates';
import { Formats } from '../../domain/formats';
import { Gestation, datingMethodLabel } from '../../domain/gestation';
import type { Mother, Pregnancy } from '../../domain/types';
import { StageCard } from '../stageCard';
import { WeightGainCard } from '../weightGainCard';
import { Card, ConfirmDialog, DisclaimerCard, Loading, Row, showToast } from '../components';
import { ChosenMaternityCard } from '../maternityCard';
import { Icon } from '../icons';
import { Link } from '../link';
import { goBack, navigate } from '../router';

/** Gestação em curso e perfil da mãe, atualizados sozinhos. */
export function usePregnancy() {
  return useLive(
    async () => {
      const pregnancy = await repos.pregnancies.active();
      // Sem gestação em curso e com a última já nascida, a aba vira "Pós-parto".
      const postpartum = !pregnancy && (await repos.pregnancies.latest())?.status === 'BORN';
      return { pregnancy, mother: await repos.mother.get(), postpartum };
    },
    [],
  );
}

const TRIMESTER = { 1: '1º trimestre', 2: '2º trimestre', 3: '3º trimestre' } as const;

function dueText(due: string, day: string): string {
  const left = Gestation.daysToDue(due, day);
  if (left > 1) return `Faltam ${left} dias para a data provável do parto (${Formats.date(due)}).`;
  if (left === 1) return `A data provável do parto é amanhã (${Formats.date(due)}).`;
  if (left === 0) return `A data provável do parto é hoje (${Formats.date(due)}).`;
  const past = -left;
  return `A data provável do parto era ${Formats.date(due)} (${past === 1 ? 'há 1 dia' : `há ${past} dias`}). Siga as orientações da sua equipe.`;
}

export function PregnancySummary({ pregnancy, mother, withLinks = true }: { pregnancy: Pregnancy; mother?: Mother; withLinks?: boolean }) {
  const day = today();
  const age = Gestation.ageDays(pregnancy.dueDate, day);
  const name = mother?.name?.trim();
  return (
    <Card tone="primary" tour="gestacao">
      <p className="label-text">
        {Formats.longDate(day)} · {TRIMESTER[Gestation.trimester(age)]}
      </p>
      <h2 style={{ fontSize: '1.375rem' }}>
        {name ? `${name}, você` : 'Você'} está com {Gestation.describe(pregnancy.dueDate, day)}
      </h2>
      <progress className="progress" max={280} value={Math.min(280, Math.max(0, age))} aria-label={`Gestação: ${Gestation.describe(pregnancy.dueDate, day)} de 40 semanas`} />
      <p>{dueText(pregnancy.dueDate, day)}</p>
      {withLinks && (
        <div className="btn-row">
          <Link className="btn small" to="gestacao/nasceu">
            {pregnancy.babiesCount === 1 ? 'O bebê nasceu' : 'Os bebês nasceram'}
          </Link>
          <Link className="btn tonal small" to="gestacao">
            Ver gestação
          </Link>
        </div>
      )}
    </Card>
  );
}

/** Atalhos das ferramentas da gestação (contrações e movimentos do bebê). */
export function ToolsCard() {
  return (
    <Card tour="ferramentas">
      <h2>Ferramentas</h2>
      <Row href="#/gestacao/contracoes" headline="Contador de contrações" support="Duração, intervalo e quando procurar a maternidade" actionLabel="Abrir" />
      <Row href="#/gestacao/movimentos" headline="Movimentos do bebê" support="Conta os movimentos e o tempo desde o último" actionLabel="Abrir" />
      <Row href="#/gestacao/checklist" headline="Checklist da maternidade" support="Documentos, mala da mãe e do bebê, casa e enxoval" actionLabel="Abrir" />
      <Row href="#/album-da-barriga" headline="Álbum da barriga" support="Uma foto por semana, para comparar e montar uma colagem" actionLabel="Abrir o álbum da barriga" />
      <Row href="#/pos-parto" headline="Pós-parto" support="O que esperar e os sinais de alerta, para ler antes e depois do parto" actionLabel="Abrir o pós-parto" />
      <Row href="#/exames" headline="Exames do pré-natal" support="Pedidos, resultados e fotos dos laudos" actionLabel="Abrir os exames do pré-natal" />
      <Row href="#/plano-de-parto" headline="Plano de parto" support="Suas escolhas para o parto, com PDF para a maternidade" actionLabel="Abrir o plano de parto" />
      <Row href="#/nomes" headline="Lista de nomes" support="Nomes que vocês estão pensando, com notas do parceiro" actionLabel="Abrir a lista de nomes" />
    </Card>
  );
}

/** A aba da mãe depois do nascimento: os atalhos do pós-parto num lugar só. As telas são as mesmas de Saúde. */
function PostpartumHub({ mother }: { mother?: Mother }) {
  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Pós-parto</h1>
      </header>
      <p className="muted">Parabéns pelo bebê! Aqui ficam as ferramentas para o seu pós-parto.</p>
      <Card tour="ferramentas">
        <h2>Ferramentas do pós-parto</h2>
        <Row href="#/pos-parto" headline="O que esperar e sinais de alerta" support="Recuperação, amamentação e quando procurar o serviço de saúde" actionLabel="Abrir o pós-parto" />
        <Row href="#/humor" headline="Humor e bem-estar" support="Um registro curto por dia, só para você" actionLabel="Abrir humor e bem-estar" />
        <Row href="#/leite" headline="Ordenha e estoque de leite" support="O que ordenhou, onde guardou e o que usar primeiro" actionLabel="Abrir ordenha e estoque de leite" />
        <Row href="#/sono" headline="Meu sono" support="Anote quando você dormiu, sem metas" actionLabel="Abrir o meu sono" />
        <Row href="#/assoalho-pelvico" headline="Assoalho pélvico" support="Cronômetro guiado com os tempos que a equipe de saúde combinou com você" actionLabel="Abrir o assoalho pélvico" />
        <Row href="#/volta-ao-trabalho" headline="Volta ao trabalho" support="Data, estoque de leite e checklist" actionLabel="Abrir a volta ao trabalho" />
      </Card>
      <Card>
        <h2>Outra gestação</h2>
        <p className="small-text muted">Quando vier outra gestação, cadastre aqui e a aba volta a ser a Gestação.</p>
        <div className="btn-row">
          <Link className="btn tonal" to="gestacao/editar">
            Cadastrar gestação
          </Link>
        </div>
      </Card>
      {mother && <MotherCard mother={mother} />}
      <DisclaimerCard />
    </>
  );
}

/** Tela Hoje de quem está grávida e ainda não cadastrou nenhum bebê. */
export function PregnancyToday({ pregnancy, mother }: { pregnancy: Pregnancy; mother?: Mother }) {
  return (
    <>
      <h1 className="sr-only">Hoje</h1>
      <PregnancySummary pregnancy={pregnancy} mother={mother} />
      <StageCard pregnancy={pregnancy} />
      <ToolsCard />
      <Card>
        <h2>Quando o bebê nascer</h2>
        <p>Toque em “O bebê nasceu”. A gestação vira o cadastro {pregnancy.babiesCount === 1 ? 'do bebê' : 'dos bebês'} e você passa a registrar vacinas, consultas, peso, alimentação e tudo mais.</p>
      </Card>
      <DisclaimerCard />
    </>
  );
}

export function PregnancyScreen() {
  const state = usePregnancy();
  const [ending, setEnding] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const header = (
    <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
      <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
        <Icon name="back" />
      </button>
      <h1>Gestação</h1>
    </header>
  );
  if (state.loading || !state.value) return <Loading />;
  const { pregnancy, mother, postpartum } = state.value;

  if (!pregnancy && postpartum) return <PostpartumHub mother={mother} />;

  if (!pregnancy) {
    return (
      <>
        {header}
        <Card>
          <p>Nenhuma gestação em andamento.</p>
          <div>
            <Link className="btn" to="gestacao/editar">
              Cadastrar gestação
            </Link>
          </div>
        </Card>
        {mother && <MotherCard mother={mother} />}
        <DisclaimerCard />
      </>
    );
  }

  const count = pregnancy.babiesCount;
  return (
    <>
      {header}
      <PregnancySummary pregnancy={pregnancy} mother={mother} withLinks={false} />
      <StageCard pregnancy={pregnancy} />
      <ChosenMaternityCard />
      <WeightGainCard pregnancy={pregnancy} mother={mother} />
      <ToolsCard />
      <Card>
        <h2>Dados da gestação</h2>
        <Row headline={pregnancy.babyName?.trim() || (count === 1 ? 'Bebê sem nome ainda' : `${count} bebês`)} support={count === 1 ? 'Bebê' : `${count} bebês (gêmeos ou mais)`} />
        <Row headline={Formats.date(pregnancy.dueDate)} support="Data provável do parto" />
        <Row headline={datingMethodLabel[pregnancy.method]} support="Como a data foi calculada" />
        <div className="btn-row">
          <Link className="btn tonal" to="gestacao/editar">
            <Icon name="edit" size={20} />
            Editar
          </Link>
          <Link className="btn tonal" to="relatorio?aba=jornada">
            <Icon name="calendar" size={20} />
            Ver a jornada
          </Link>
          <Link className="btn" to="gestacao/nasceu">
            {count === 1 ? 'O bebê nasceu' : 'Os bebês nasceram'}
          </Link>
        </div>
      </Card>
      {mother && <MotherCard mother={mother} />}
      <Card>
        <h2>Encerrar ou apagar</h2>
        <p className="small-text muted">Se a gestação terminou antes do parto, sentimos muito. Você decide o que fazer com os dados, no seu tempo.</p>
        <div className="btn-row">
          <button type="button" className="btn outline" onClick={() => setEnding(true)}>
            Encerrar acompanhamento
          </button>
          <button type="button" className="btn danger-outline" onClick={() => setDeleting(true)}>
            <Icon name="delete" size={20} />
            Apagar gestação e meus dados
          </button>
        </div>
      </Card>
      <DisclaimerCard />

      <ConfirmDialog
        open={ending}
        title="Encerrar o acompanhamento?"
        message="A gestação deixa de aparecer em Hoje, mas os dados continuam guardados neste aparelho. Você pode cadastrar outra gestação quando quiser."
        confirmLabel="Encerrar"
        onCancel={() => setEnding(false)}
        onConfirm={async () => {
          setEnding(false);
          await repos.pregnancies.end(pregnancy);
          showToast('Acompanhamento encerrado.');
          navigate('hoje');
        }}
      />
      <ConfirmDialog
        open={deleting}
        title="Apagar a gestação e os seus dados?"
        message="A gestação, o seu perfil e os seus registros (consultas, vacinas, remédios, sintomas, medidas, momentos e fotos) serão apagados deste aparelho. Os bebês já cadastrados continuam. Essa ação não pode ser desfeita."
        confirmLabel="Apagar"
        danger
        onCancel={() => setDeleting(false)}
        onConfirm={async () => {
          setDeleting(false);
          await repos.pregnancies.deleteAll();
          showToast('Gestação e perfil apagados deste aparelho.');
          navigate('hoje');
        }}
      />
    </>
  );
}

function MotherCard({ mother }: { mother: Mother }) {
  return (
    <Card>
      <h2>Você</h2>
      <Row headline={mother.name?.trim() || 'Sem nome informado'} support="Como você quer ser chamada" />
      {mother.bloodType && <Row headline={mother.bloodType} support="Tipo sanguíneo" />}
      <div>
        <Link className="btn tonal small" to="gestacao/editar">
          <Icon name="edit" size={18} />
          Editar
        </Link>
      </div>
    </Card>
  );
}
