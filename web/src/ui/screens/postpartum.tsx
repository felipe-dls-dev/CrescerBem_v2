// Pós-parto (Saúde → Pós-parto, perfil da mãe): o que a Caderneta Brasileira da Gestante diz sobre o corpo, os sinais de
// alerta, a amamentação, as emoções e o planejamento reprodutivo. O app só mostra o texto da caderneta e manda procurar o
// serviço de saúde: não diagnostica. Os registros (temperatura, sintoma, pressão) vão pelas telas que já existem.

import { repos } from '../../data/repo';
import { useLive } from '../../data/live';
import {
  ALERT_INTRO,
  ALERT_SIGNS,
  BABY_BLUES,
  BREASTFEEDING,
  BREASTFEEDING_SUPPORT,
  CARE_TIPS,
  COMMON_CHANGES,
  CONTRACEPTION,
  EMOTIONAL_ALERTS,
  EMOTIONS_INTRO,
  MEDICATION_NOTE,
  MENTAL_HEALTH_ASK_FOR_HELP,
  POSTPARTUM_DEPRESSION,
  POSTPARTUM_PLAN_TOPICS,
  POSTPARTUM_SOURCE,
  type PostpartumBlock,
} from '../../content/postpartum';
import { today } from '../../domain/dates';
import { Formats } from '../../domain/formats';
import { POSTPARTUM_VISITS_NOTE, birthDateOf, postpartumDay } from '../../domain/postpartum';
import { Card, Loading, Section } from '../components';
import { useBabyContext } from '../context';
import { Icon } from '../icons';
import { Link } from '../link';
import { formPath, goBack } from '../router';

function Block({ block, headingLevel = 3 }: { block: PostpartumBlock; headingLevel?: 2 | 3 }) {
  const Heading = `h${headingLevel}` as 'h2' | 'h3';
  return (
    <div style={{ display: 'grid', gap: 6 }}>
      <Heading style={{ fontSize: '1rem' }}>{block.title}</Heading>
      {block.intro && <p className="small-text">{block.intro}</p>}
      <ul style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 4 }}>
        {block.items.map((item) => (
          <li key={item} style={{ overflowWrap: 'anywhere' }}>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PostpartumScreen() {
  const { baby } = useBabyContext();
  const pregnancy = useLive(() => repos.pregnancies.latest(), []);
  if (pregnancy.loading) return <Loading />;
  const birth = birthDateOf(pregnancy.value);
  const day = postpartumDay(birth, today());
  const isMother = !!baby?.isMother;

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <button type="button" className="icon-btn" onClick={goBack} aria-label="Voltar">
          <Icon name="back" />
        </button>
        <h1>Pós-parto</h1>
      </header>

      <Card tone="primary">
        {day !== null && birth ? (
          <p>
            <strong>Dia {day} do pós-parto.</strong> O parto foi em {Formats.date(birth)}.
          </p>
        ) : (
          <p>O que a caderneta diz sobre o corpo, a amamentação e as emoções depois do parto. Dá para ler antes e consultar quando precisar.</p>
        )}
        <p className="small-text">{POSTPARTUM_VISITS_NOTE}</p>
        <p className="small-text muted">Este conteúdo é da caderneta e não substitui a equipe de saúde. Em emergência, ligue 192 (SAMU).</p>
      </Card>

      <Card tone="warn">
        <h2>Sinais para procurar um serviço de saúde agora</h2>
        <p className="small-text">{ALERT_INTRO}</p>
        <div style={{ display: 'grid', gap: 14 }}>
          {ALERT_SIGNS.map((block) => (
            <Block key={block.title} block={block} />
          ))}
        </div>
        <div className="btn-row">
          <a className="btn danger" href="tel:192">
            Ligar para o SAMU (192)
          </a>
        </div>
      </Card>

      <Card>
        <h2>Anotar agora</h2>
        {!isMother && <p className="small-text muted">Para anotar, troque para o seu perfil (a mãe) no topo da tela.</p>}
        <div className="btn-row">
          <Link className="btn tonal small" to={formPath({ type: 'TEMPERATURE' })}>
            Temperatura
          </Link>
          <Link className="btn tonal small" to={formPath({ type: 'GROWTH', preset: 'BLOOD_PRESSURE' })}>
            Pressão arterial
          </Link>
          <Link className="btn tonal small" to={formPath({ type: 'HEALTH_EVENT' })}>
            Sintoma
          </Link>
          <Link className="btn text small" to="contatos">
            Contatos úteis
          </Link>
        </div>
      </Card>

      <Section title="O que é comum nos primeiros dias" subtitle="Mudanças no corpo e cuidados">
        <div className="pad" style={{ display: 'grid', gap: 14 }}>
          <Block block={COMMON_CHANGES} />
          <Block block={CARE_TIPS} />
        </div>
      </Section>

      <Section title="Amamentação" subtitle="Dificuldades comuns e quando pedir ajuda">
        <div className="pad" style={{ display: 'grid', gap: 14 }}>
          {BREASTFEEDING.map((block) => (
            <Block key={block.title} block={block} />
          ))}
          <p className="small-text">{BREASTFEEDING_SUPPORT}</p>
        </div>
      </Section>

      <Section title="Emoções e saúde mental" subtitle="Baby blues, sinais de alerta e onde buscar ajuda">
        <div className="pad" style={{ display: 'grid', gap: 14 }}>
          <p>{EMOTIONS_INTRO}</p>
          <Block block={EMOTIONAL_ALERTS} />
          <div style={{ display: 'grid', gap: 6 }}>
            <h3 style={{ fontSize: '1rem' }}>Baby blues e depressão pós-parto</h3>
            <p className="small-text">{BABY_BLUES}</p>
            <p className="small-text">{POSTPARTUM_DEPRESSION}</p>
            <p className="small-text">{MEDICATION_NOTE}</p>
          </div>
          <p className="small-text">{MENTAL_HEALTH_ASK_FOR_HELP}</p>
          <div className="btn-row">
            <a className="btn tonal small" href="tel:188">
              CVV 188: apoio emocional
            </a>
            <a className="btn danger small" href="tel:192">
              SAMU 192
            </a>
          </div>
        </div>
      </Section>

      <Section title="Plano de pós-parto" subtitle="O que conversar com a equipe">
        <div className="pad">
          <Block block={POSTPARTUM_PLAN_TOPICS} />
        </div>
      </Section>

      <Section title="Planejamento sexual e reprodutivo" subtitle="Seu direito à informação continua">
        <div className="pad">
          <Block block={CONTRACEPTION} />
        </div>
      </Section>

      <p className="small-text muted">Fonte: {POSTPARTUM_SOURCE}.</p>
    </>
  );
}
